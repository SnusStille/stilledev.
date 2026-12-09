// @ts-nocheck
/**
 * ActiveTheory 3D Mathematical Primitives & Asset Loaders
 * Vector2/3/4, Matrix3/4, Quaternion, Euler, Ray, Draco Loader
 */

import '../webgl/HydraWebGL';

class Box2 {
  constructor(min, max) {
    this.min = min !== undefined ? min : new Vector2(Infinity, Infinity);
    this.max = max !== undefined ? max : new Vector2(-Infinity, -Infinity);
  }
  set(min, max) {
    this.min.copy(min);
    this.max.copy(max);
    return this;
  }
  setFromPoints(points) {
    this.makeEmpty();
    for (let index = 0, il = points.length; index < il; index++) {
      this.expandByPoint(points[index]);
    }
    return this;
  }
  setFromCenterAndSize(center, size) {
    let v1 = this.V1 || new Vector2();
    this.V1 = v1;
    let halfSize = v1.copy(size).multiplyScalar(0.5);
    this.min.copy(center).sub(halfSize);
    this.max.copy(center).add(halfSize);
    return this;
  }
  clone() {
    return new Box2().copy(this);
  }
  copy(box) {
    this.min.copy(box.min);
    this.max.copy(box.max);
    return this;
  }
  makeEmpty() {
    this.min.x = this.min.y = Infinity;
    this.max.x = this.max.y = -Infinity;
    return this;
  }
  isEmpty() {
    return this.max.x < this.min.x || this.max.y < this.min.y;
  }
  getCenter(target) {
    if (this.isEmpty()) {
      return target.set(0, 0);
    } else {
      return target.addVectors(this.min, this.max).multiplyScalar(0.5);
    }
  }
  getSize(target) {
    if (this.isEmpty()) {
      return target.set(0, 0);
    } else {
      return target.subVectors(this.max, this.min);
    }
  }
  expandByPoint(point) {
    this.min.min(point);
    this.max.max(point);
    return this;
  }
  expandByVector(vector) {
    this.min.sub(vector);
    this.max.add(vector);
    return this;
  }
  expandByScalar(scalar) {
    this.min.addScalar(-scalar);
    this.max.addScalar(scalar);
    return this;
  }
  containsPoint(point) {
    return !(point.x < this.min.x) && !(point.x > this.max.x) && !(point.y < this.min.y) && !(point.y > this.max.y);
  }
  containsBox(box) {
    return this.min.x <= box.min.x && box.max.x <= this.max.x && this.min.y <= box.min.y && box.max.y <= this.max.y;
  }
  getParameter(point, target) {
    return target.set((point.x - this.min.x) / (this.max.x - this.min.x), (point.y - this.min.y) / (this.max.y - this.min.y));
  }
  intersectsBox(box) {
    return !(box.max.x < this.min.x) && !(box.min.x > this.max.x) && !(box.max.y < this.min.y) && !(box.min.y > this.max.y);
  }
  clampPoint(point, target) {
    return target.copy(point).clamp(this.min, this.max);
  }
  distanceToPoint(point) {
    let v1 = this.V1 || new Vector2();
    this.V1 = v1;
    return v1.copy(point).clamp(this.min, this.max).sub(point).length();
  }
  intersect(box) {
    this.min.max(box.min);
    this.max.min(box.max);
    return this;
  }
  union(box) {
    this.min.min(box.min);
    this.max.max(box.max);
    return this;
  }
  translate(offset) {
    this.min.add(offset);
    this.max.add(offset);
    return this;
  }
  equals(box) {
    return box.min.equals(this.min) && box.max.equals(this.max);
  }
}
class Box3 {
  constructor(min, max) {
    this.min = min !== undefined ? min : new Vector3(Infinity, Infinity, Infinity);
    this.max = max !== undefined ? max : new Vector3(-Infinity, -Infinity, -Infinity);
  }
  set(min, max) {
    this.min.copy(min);
    this.max.copy(max);
    return this;
  }
  setFromArray(array) {
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let index = 0, l = array.length; index < l; index += 3) {
      let x = array[index];
      let y = array[index + 1];
      let z = array[index + 2];
      if (x < minX) {
        minX = x;
      }
      if (y < minY) {
        minY = y;
      }
      if (z < minZ) {
        minZ = z;
      }
      if (x > maxX) {
        maxX = x;
      }
      if (y > maxY) {
        maxY = y;
      }
      if (z > maxZ) {
        maxZ = z;
      }
    }
    this.min.set(minX, minY, minZ);
    this.max.set(maxX, maxY, maxZ);
    return this;
  }
  setFromBufferAttribute(attribute) {
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let index = 0, l = attribute.count; index < l; index++) {
      let x = attribute.array[index * 3 + 0];
      let y = attribute.array[index * 3 + 1];
      let z = attribute.array[index * 3 + 2];
      if (x < minX) {
        minX = x;
      }
      if (y < minY) {
        minY = y;
      }
      if (z < minZ) {
        minZ = z;
      }
      if (x > maxX) {
        maxX = x;
      }
      if (y > maxY) {
        maxY = y;
      }
      if (z > maxZ) {
        maxZ = z;
      }
    }
    this.min.set(minX, minY, minZ);
    this.max.set(maxX, maxY, maxZ);
    return this;
  }
  setFromPoints(points) {
    this.makeEmpty();
    for (let index = 0, il = points.length; index < il; index++) {
      this.expandByPoint(points[index]);
    }
    return this;
  }
  setFromCenterAndSize(center, size) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    let halfSize = v1.copy(size).multiplyScalar(0.5);
    this.min.copy(center).sub(halfSize);
    this.max.copy(center).add(halfSize);
    return this;
  }
  setFromObject(object) {
    this.makeEmpty();
    return this.expandByObject(object);
  }
  clone() {
    return new Box3().copy(this);
  }
  copy(box) {
    this.min.copy(box.min);
    this.max.copy(box.max);
    return this;
  }
  makeEmpty() {
    this.min.x = this.min.y = this.min.z = Infinity;
    this.max.x = this.max.y = this.max.z = -Infinity;
    return this;
  }
  isEmpty() {
    return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z;
  }
  getCenter(target) {
    if (this.isEmpty()) {
      return target.set(0, 0, 0);
    } else {
      return target.addVectors(this.min, this.max).multiplyScalar(0.5);
    }
  }
  getSize(target) {
    if (this.isEmpty()) {
      return target.set(0, 0, 0);
    } else {
      return target.subVectors(this.max, this.min);
    }
  }
  expandByPoint(point) {
    this.min.min(point);
    this.max.max(point);
    return this;
  }
  expandByVector(vector) {
    this.min.sub(vector);
    this.max.add(vector);
    return this;
  }
  expandByScalar(scalar) {
    this.min.addScalar(-scalar);
    this.max.addScalar(scalar);
    return this;
  }
  expandByObject(object, local, onlyvisible) {
    let scope;
    let i;
    let l;
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    scope = this;
    object.updateMatrixWorld(true);
    object.traverse(node => {
      if (onlyvisible && !node.visible) {
        return;
      }
      if (node.isGizmo) {
        return;
      }
      let geometry = node.geometry;
      if (!geometry) {
        return;
      }
      let attribute = geometry.attributes.position;
      if (attribute !== undefined) {
        i = 0;
        l = attribute.count;
        for (; i < l; i++) {
          v1.fromBufferAttribute(attribute, i).applyMatrix4(local ? node.matrix : node.matrixWorld);
          scope.expandByPoint(v1);
        }
      }
    });
    return this;
  }
  containsPoint(point) {
    return !(point.x < this.min.x) && !(point.x > this.max.x) && !(point.y < this.min.y) && !(point.y > this.max.y) && !(point.z < this.min.z) && !(point.z > this.max.z);
  }
  containsBox(box) {
    return this.min.x <= box.min.x && box.max.x <= this.max.x && this.min.y <= box.min.y && box.max.y <= this.max.y && this.min.z <= box.min.z && box.max.z <= this.max.z;
  }
  getParameter(point, target) {
    return target.set((point.x - this.min.x) / (this.max.x - this.min.x), (point.y - this.min.y) / (this.max.y - this.min.y), (point.z - this.min.z) / (this.max.z - this.min.z));
  }
  intersectsBox(box) {
    return !(box.max.x < this.min.x) && !(box.min.x > this.max.x) && !(box.max.y < this.min.y) && !(box.min.y > this.max.y) && !(box.max.z < this.min.z) && !(box.min.z > this.max.z);
  }
  intersectsSphere(sphere) {
    let closestPoint = this.V1 || new Vector3();
    this.V1 = closestPoint;
    this.clampPoint(sphere.center, closestPoint);
    return closestPoint.distanceToSquared(sphere.center) <= sphere.radius * sphere.radius;
  }
  intersectsPlane(plane) {
    let min;
    let max;
    if (plane.normal.x > 0) {
      min = plane.normal.x * this.min.x;
      max = plane.normal.x * this.max.x;
    } else {
      min = plane.normal.x * this.max.x;
      max = plane.normal.x * this.min.x;
    }
    if (plane.normal.y > 0) {
      min += plane.normal.y * this.min.y;
      max += plane.normal.y * this.max.y;
    } else {
      min += plane.normal.y * this.max.y;
      max += plane.normal.y * this.min.y;
    }
    if (plane.normal.z > 0) {
      min += plane.normal.z * this.min.z;
      max += plane.normal.z * this.max.z;
    } else {
      min += plane.normal.z * this.max.z;
      max += plane.normal.z * this.min.z;
    }
    return min <= plane.constant && max >= plane.constant;
  }
  intersectsTriangle(triangle) {
    let v0 = this.V0 || new Vector3();
    this.V0 = v0;
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    let v2 = this.V2 || new Vector3();
    this.V2 = v2;
    let f0 = this.F0 || new Vector3();
    this.F0 = f0;
    let f1 = this.F1 || new Vector3();
    this.F1 = f1;
    let f2 = this.F2 || new Vector3();
    this.F2 = f2;
    let testAxis = this.V3 || new Vector3();
    this.V3 = testAxis;
    let center = this.V4 || new Vector3();
    this.V4 = center;
    let extents = this.V5 || new Vector3();
    this.V5 = extents;
    let triangleNormal = this.V6 || new Vector3();
    function satForAxes(axes) {
      let i;
      let j;
      i = 0;
      j = axes.length - 3;
      for (; i <= j; i += 3) {
        testAxis.fromArray(axes, i);
        let r = extents.x * Math.abs(testAxis.x) + extents.y * Math.abs(testAxis.y) + extents.z * Math.abs(testAxis.z);
        let p0 = v0.dot(testAxis);
        let p1 = v1.dot(testAxis);
        let p2 = v2.dot(testAxis);
        if (Math.max(-Math.max(p0, p1, p2), Math.min(p0, p1, p2)) > r) {
          return false;
        }
      }
      return true;
    }
    this.V6 = triangleNormal;
    if (this.isEmpty()) {
      return false;
    }
    this.getCenter(center);
    extents.subVectors(this.max, center);
    v0.subVectors(triangle.a, center);
    v1.subVectors(triangle.b, center);
    v2.subVectors(triangle.c, center);
    f0.subVectors(v1, v0);
    f1.subVectors(v2, v1);
    f2.subVectors(v0, v2);
    let axes = [0, -f0.z, f0.y, 0, -f1.z, f1.y, 0, -f2.z, f2.y, f0.z, 0, -f0.x, f1.z, 0, -f1.x, f2.z, 0, -f2.x, -f0.y, f0.x, 0, -f1.y, f1.x, 0, -f2.y, f2.x, 0];
    return !!satForAxes(axes) && (axes = [1, 0, 0, 0, 1, 0, 0, 0, 1], !!satForAxes(axes) && (triangleNormal.crossVectors(f0, f1), axes = [triangleNormal.x, triangleNormal.y, triangleNormal.z], satForAxes(axes)));
  }
  clampPoint(point, target) {
    return target.copy(point).clamp(this.min, this.max);
  }
  distanceToPoint(point) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    return v1.copy(point).clamp(this.min, this.max).sub(point).length();
  }
  getBoundingSphere(target = new Sphere()) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    this.getCenter(target.center);
    target.radius = this.getSize(v1).length() * 0.5;
    return target;
  }
  intersect(box) {
    this.min.max(box.min);
    this.max.min(box.max);
    if (this.isEmpty()) {
      this.makeEmpty();
    }
    return this;
  }
  union(box) {
    this.min.min(box.min);
    this.max.max(box.max);
    return this;
  }
  applyMatrix4(matrix) {
    if (this.isEmpty()) {
      return this;
    }
    let m = matrix.elements;
    let xax = m[0] * this.min.x;
    let xay = m[1] * this.min.x;
    let xaz = m[2] * this.min.x;
    let xbx = m[0] * this.max.x;
    let xby = m[1] * this.max.x;
    let xbz = m[2] * this.max.x;
    let yax = m[4] * this.min.y;
    let yay = m[5] * this.min.y;
    let yaz = m[6] * this.min.y;
    let ybx = m[4] * this.max.y;
    let yby = m[5] * this.max.y;
    let ybz = m[6] * this.max.y;
    let zax = m[8] * this.min.z;
    let zay = m[9] * this.min.z;
    let zaz = m[10] * this.min.z;
    let zbx = m[8] * this.max.z;
    let zby = m[9] * this.max.z;
    let zbz = m[10] * this.max.z;
    this.min.x = Math.min(xax, xbx) + Math.min(yax, ybx) + Math.min(zax, zbx) + m[12];
    this.min.y = Math.min(xay, xby) + Math.min(yay, yby) + Math.min(zay, zby) + m[13];
    this.min.z = Math.min(xaz, xbz) + Math.min(yaz, ybz) + Math.min(zaz, zbz) + m[14];
    this.max.x = Math.max(xax, xbx) + Math.max(yax, ybx) + Math.max(zax, zbx) + m[12];
    this.max.y = Math.max(xay, xby) + Math.max(yay, yby) + Math.max(zay, zby) + m[13];
    this.max.z = Math.max(xaz, xbz) + Math.max(yaz, ybz) + Math.max(zaz, zbz) + m[14];
    return this;
  }
  translate(offset) {
    this.min.add(offset);
    this.max.add(offset);
    return this;
  }
  equals(box) {
    return box.min.equals(this.min) && box.max.equals(this.max);
  }
  setFromBufferAttribute(attribute) {
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let index = 0, l = attribute.count; index < l; index++) {
      let x = attribute.array[index * 3 + 0];
      let y = attribute.array[index * 3 + 1];
      let z = attribute.array[index * 3 + 2];
      if (x < minX) {
        minX = x;
      }
      if (y < minY) {
        minY = y;
      }
      if (z < minZ) {
        minZ = z;
      }
      if (x > maxX) {
        maxX = x;
      }
      if (y > maxY) {
        maxY = y;
      }
      if (z > maxZ) {
        maxZ = z;
      }
    }
    this.min.set(minX, minY, minZ);
    this.max.set(maxX, maxY, maxZ);
    return this;
  }
}
class Color {
  constructor(red, green, blue) {
    if (red == null && green == null && blue == null) {
      return this.setRGB(1, 1, 1);
    } else if (green === undefined && blue === undefined) {
      return this.set(red);
    } else {
      this.setRGB(red, green, blue);
      return;
    }
  }
  set(value) {
    if (value && value instanceof Color) {
      this.copy(value);
    } else if (typeof value == "number") {
      this.setHex(value);
    } else if (typeof value == "string") {
      this.setStyle(value);
    }
    return this;
  }
  setScalar(scalar) {
    this.r = scalar;
    this.g = scalar;
    this.b = scalar;
    return this;
  }
  setHex(hex) {
    hex = Math.floor(hex);
    this.r = (hex >> 16 & 255) / 255;
    this.g = (hex >> 8 & 255) / 255;
    this.b = (hex & 255) / 255;
    return this;
  }
  setStyle(string) {
    return this.setHex(Number(string.replace("#", "0x")));
  }
  setRGB(red, green, blue) {
    this.r = red;
    this.g = green;
    this.b = blue;
    return this;
  }
  setHSL(h, s, l) {
    if (h instanceof ColorHSL) {
      return h.getRGB(this);
    } else if (this.target) {
      this.target.setHSL(h, s, l).getRGB(this);
      return;
    } else {
      return this.target = new ColorHSL(h, s, l);
    }
  }
  clone() {
    return new Color(this.r, this.g, this.b);
  }
  copy(color) {
    this.r = color.r;
    this.g = color.g;
    this.b = color.b;
    return this;
  }
  copyGammaToLinear(color, gammaFactor = 2) {
    this.r = Math.pow(color.r, gammaFactor);
    this.g = Math.pow(color.g, gammaFactor);
    this.b = Math.pow(color.b, gammaFactor);
    return this;
  }
  copyLinearToGamma(color, gammaFactor = 2) {
    let safeInverse = gammaFactor > 0 ? 1 / gammaFactor : 1;
    this.r = Math.pow(color.r, safeInverse);
    this.g = Math.pow(color.g, safeInverse);
    this.b = Math.pow(color.b, safeInverse);
    return this;
  }
  convertGammaToLinear(gammaFactor) {
    this.copyGammaToLinear(this, gammaFactor);
    return this;
  }
  convertLinearToGamma(gammaFactor) {
    this.copyLinearToGamma(this, gammaFactor);
    return this;
  }
  getHex() {
    return this.r * 255 << 16 ^ this.g * 255 << 8 ^ this.b * 255 << 0;
  }
  getHexString() {
    return "#" + ("000000" + this.getHex().toString(16)).slice(-6);
  }
  getHSL() {
    if (this.target) {
      return this.target.setRGB(this.r, this.g, this.b);
    } else {
      return this.target = new ColorHSL(this);
    }
  }
  tween(color, time, ease, delay) {
    const _this = this;
    _this.tweenObj ||= {
      v: 0
    };
    _this.tweenObj.v = 0;
    let clone = this.clone();
    return TweenManager.tween(_this.tweenObj, {
      v: 1
    }, time, ease, delay).onUpdate(_ => {
      _this.copy(clone).lerp(color, _this.tweenObj.v);
    });
  }
  offsetHSL(h, s, l) {
    if (this.target) {
      this.target.setRGB(this.r, this.g, this.b);
    } else {
      this.target = new ColorHSL(this);
    }
    this.target.h += h;
    this.target.s += s;
    this.target.l += l;
    return this.target.getRGB(this);
  }
  add(color) {
    this.r += color.r;
    this.g += color.g;
    this.b += color.b;
    return this;
  }
  addColors(color1, color2) {
    this.r = color1.r + color2.r;
    this.g = color1.g + color2.g;
    this.b = color1.b + color2.b;
    return this;
  }
  addScalar(s) {
    this.r += s;
    this.g += s;
    this.b += s;
    return this;
  }
  sub(color) {
    this.r = Math.max(0, this.r - color.r);
    this.g = Math.max(0, this.g - color.g);
    this.b = Math.max(0, this.b - color.b);
    return this;
  }
  multiply(color) {
    this.r *= color.r;
    this.g *= color.g;
    this.b *= color.b;
    return this;
  }
  multiplyScalar(s) {
    this.r *= s;
    this.g *= s;
    this.b *= s;
    return this;
  }
  invert() {
    this.r = 1 - this.r;
    this.g = 1 - this.g;
    this.b = 1 - this.b;
    return this;
  }
  lerp(color, alpha, hz) {
    this.r = Math.lerp(color.r, this.r, alpha, hz);
    this.g = Math.lerp(color.g, this.g, alpha, hz);
    this.b = Math.lerp(color.b, this.b, alpha, hz);
    return this;
  }
  equals(c) {
    return c.r === this.r && c.g === this.g && c.b === this.b;
  }
  fromArray(array, offset = 0) {
    this.r = array[offset];
    this.g = array[offset + 1];
    this.b = array[offset + 2];
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this.r;
    array[offset + 1] = this.g;
    array[offset + 2] = this.b;
    return array;
  }
  toRGBA(alpha = 1) {
    return `rgba(${Math.floor(this.r * 255)}, ${Math.floor(this.g * 255)}, ${Math.floor(this.b * 255)}, ${alpha})`;
  }
}
class ColorHSL {
  constructor(h, s, l) {
    if (h === undefined && s === undefined && l === undefined) {
      return this.setHSL(0, 0, 1);
    } else if (s === undefined && l === undefined) {
      return this.set(h);
    } else {
      this.setHSL(h, s, l);
      return;
    }
  }
  copy(colorHSL) {
    this.h = colorHSL.h;
    this.s = colorHSL.s;
    this.l = colorHSL.l;
    return this;
  }
  getRGB(target = new Color()) {
    function hue2rgb(p, q, t) {
      if (t < 0) {
        t += 1;
      }
      if (t > 1) {
        t -= 1;
      }
      if (t < 1 / 6) {
        return p + (q - p) * 6 * t;
      } else if (t < 0.5) {
        return q;
      } else if (t < 2 / 3) {
        return p + (q - p) * 6 * (2 / 3 - t);
      } else {
        return p;
      }
    }
    let h = Math.euclideanModulo(this.h, 1);
    let s = Math.clamp(this.s, 0, 1);
    let l = Math.clamp(this.l, 0, 1);
    if (s === 0) {
      target.r = target.g = target.b = l;
    } else {
      let p = l <= 0.5 ? l * (1 + s) : l + s - l * s;
      let q = l * 2 - p;
      target.r = hue2rgb(q, p, h + 1 / 3);
      target.g = hue2rgb(q, p, h);
      target.b = hue2rgb(q, p, h - 1 / 3);
    }
    return target;
  }
  set(value) {
    if (value && value instanceof ColorHSL) {
      this.copy(value);
    } else if (value && value instanceof Color) {
      this.setRGB(value.r, value.g, value.b);
    } else if (typeof value == "number") {
      this.setHex(value);
    } else if (typeof value == "string") {
      this.setStyle(value);
    }
    return this;
  }
  setHex(hex) {
    const r = ((hex = Math.floor(hex)) >> 16 & 255) / 255;
    const g = (hex >> 8 & 255) / 255;
    const b = (hex & 255) / 255;
    return this.setRGB(r, g, b);
  }
  setStyle(string) {
    return this.setHex(Number(string.replace("#", "0x")));
  }
  setRGB(red, green, blue) {
    let hue;
    let saturation;
    let max = Math.max(red, green, blue);
    let min = Math.min(red, green, blue);
    let lightness = (min + max) / 2;
    if (min === max) {
      hue = 0;
      saturation = 0;
    } else {
      let delta = max - min;
      saturation = lightness <= 0.5 ? delta / (max + min) : delta / (2 - max - min);
      switch (max) {
        case red:
          hue = (green - blue) / delta + (green < blue ? 6 : 0);
          break;
        case green:
          hue = (blue - red) / delta + 2;
          break;
        case blue:
          hue = (red - green) / delta + 4;
      }
      hue /= 6;
    }
    this.h = hue;
    this.s = saturation;
    this.l = lightness;
    return this;
  }
  setHSL(h, s, l) {
    this.h = h;
    this.s = s;
    this.l = l;
    return this;
  }
}
class ColorLAB {
  constructor(l, a, b) {
    if (l === undefined && a === undefined && b === undefined) {
      return this.setLAB(100, 0, 0);
    } else if (a === undefined && b === undefined) {
      return this.set(l);
    } else {
      this.setLAB(l, a, b);
      return;
    }
  }
  copy(colorLAB) {
    this.l = colorLAB.l;
    this.a = colorLAB.a;
    this.b = colorLAB.b;
    return this;
  }
  deltaECIE94(colorLAB) {
    var deltaL = this.l - colorLAB.l;
    var deltaA = this.a - colorLAB.a;
    var deltaB = this.b - colorLAB.b;
    var c1 = Math.sqrt(this.a * this.a + this.b * this.b);
    var deltaC = c1 - Math.sqrt(colorLAB.a * colorLAB.a + colorLAB.b * colorLAB.b);
    var deltaH = deltaA * deltaA + deltaB * deltaB - deltaC * deltaC;
    var deltaLKlsl = deltaL / 1;
    var deltaCkcsc = deltaC / (1 + c1 * 0.045);
    var deltaHkhsh = (deltaH = deltaH < 0 ? 0 : Math.sqrt(deltaH)) / (1 + c1 * 0.015);
    var i = deltaLKlsl * deltaLKlsl + deltaCkcsc * deltaCkcsc + deltaHkhsh * deltaHkhsh;
    if (i < 0) {
      return 0;
    } else {
      return Math.sqrt(i);
    }
  }
  getRGB(target = new Color()) {
    let y = (this.l + 16) / 116;
    let x = this.a / 500 + y;
    let z = y - this.b / 200;
    x = (x * x * x > 0.008856 ? x * x * x : (x - 16 / 116) / 7.787) * 0.95047;
    y = y * y * y > 0.008856 ? y * y * y : (y - 16 / 116) / 7.787;
    z = (z * z * z > 0.008856 ? z * z * z : (z - 16 / 116) / 7.787) * 1.08883;
    target.r = x * 3.2406 + y * -1.5372 + z * -0.4986;
    target.g = x * -0.9689 + y * 1.8758 + z * 0.0415;
    target.b = x * 0.0557 + y * -0.204 + z * 1.057;
    target.r = Math.clamp(target.r > 0.0031308 ? Math.pow(target.r, 1 / 2.4) * 1.055 - 0.055 : target.r * 12.92);
    target.g = Math.clamp(target.g > 0.0031308 ? Math.pow(target.g, 1 / 2.4) * 1.055 - 0.055 : target.g * 12.92);
    target.b = Math.clamp(target.b > 0.0031308 ? Math.pow(target.b, 1 / 2.4) * 1.055 - 0.055 : target.b * 12.92);
    return target;
  }
  set(value) {
    if (value && value instanceof ColorLAB) {
      this.copy(value);
    } else if (value && value instanceof Color) {
      this.setRGB(value.r, value.g, value.b);
    } else if (typeof value == "number") {
      this.setHex(value);
    } else if (typeof value == "string") {
      this.setStyle(value);
    }
    return this;
  }
  setHex(hex) {
    const r = ((hex = Math.floor(hex)) >> 16 & 255) / 255;
    const g = (hex >> 8 & 255) / 255;
    const b = (hex & 255) / 255;
    return this.setRGB(r, g, b);
  }
  setStyle(string) {
    return this.setHex(Number(string.replace("#", "0x")));
  }
  setRGB(red, green, blue) {
    let x;
    let y;
    let z;
    x = ((red = red > 0.04045 ? Math.pow((red + 0.055) / 1.055, 2.4) : red / 12.92) * 0.4124 + (green = green > 0.04045 ? Math.pow((green + 0.055) / 1.055, 2.4) : green / 12.92) * 0.3576 + (blue = blue > 0.04045 ? Math.pow((blue + 0.055) / 1.055, 2.4) : blue / 12.92) * 0.1805) / 0.95047;
    y = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    z = (red * 0.0193 + green * 0.1192 + blue * 0.9505) / 1.08883;
    x = x > 0.008856 ? Math.pow(x, 1 / 3) : x * 7.787 + 16 / 116;
    y = y > 0.008856 ? Math.pow(y, 1 / 3) : y * 7.787 + 16 / 116;
    z = z > 0.008856 ? Math.pow(z, 1 / 3) : z * 7.787 + 16 / 116;
    this.l = y * 116 - 16;
    this.a = (x - y) * 500;
    this.b = (y - z) * 200;
    return this;
  }
  setLAB(l, a, b) {
    this.l = l;
    this.a = a;
    this.b = b;
    return this;
  }
}
class Cylindrical {
  constructor(radius = 1, theta = 0, y = 0) {
    this.radius = radius;
    this.theta = theta;
    this.y = y;
  }
  set(radius, theta, y) {
    this.radius = radius;
    this.theta = theta;
    this.y = y;
    return this;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(other) {
    this.radius = other.radius;
    this.theta = other.theta;
    this.y = other.y;
    return this;
  }
  setFromVector3(vec3) {
    this.radius = Math.sqrt(vec3.x * vec3.x + vec3.z * vec3.z);
    this.theta = Math.atan2(vec3.x, vec3.z);
    this.y = vec3.y;
    return this;
  }
}
class Euler {
  constructor(x, y, z, order) {
    this._x = x || 0;
    this._y = y || 0;
    this._z = z || 0;
    this._order = order || "XYZ";
    this.isEuler = true;
  }
  get x() {
    return this._x;
  }
  set x(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Euler::NaN");
    }
    let dirty = Math.abs(this._x - v) > Base3D.DIRTY_EPSILON;
    this._x = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  get y() {
    return this._y;
  }
  set y(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Euler::NaN");
    }
    let dirty = Math.abs(this._y - v) > Base3D.DIRTY_EPSILON;
    this._y = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  get z() {
    return this._z;
  }
  set z(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Euler::NaN");
    }
    let dirty = Math.abs(this._z - v) > Base3D.DIRTY_EPSILON;
    this._z = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  set order(value) {
    this._order = value;
    this.onChangeCallback();
  }
  get order() {
    return this._order;
  }
  set(x, y, z, order) {
    this._x = x;
    this._y = y;
    this._z = z;
    this._order = order || this._order;
    this.onChangeCallback();
    return this;
  }
  clone() {
    return new Euler(this._x, this._y, this._z, this._order);
  }
  copy(euler) {
    this._x = euler.x;
    this._y = euler.y;
    this._z = euler.z;
    if (euler._order) {
      this._order = euler._order;
    }
    this.onChangeCallback();
    return this;
  }
  setFromRotationMatrix(m, order, update) {
    let clamp = Math.clamp;
    let te = m.elements;
    let m11 = te[0];
    let m12 = te[4];
    let m13 = te[8];
    let m21 = te[1];
    let m22 = te[5];
    let m23 = te[9];
    let m31 = te[2];
    let m32 = te[6];
    let m33 = te[10];
    if ((order = order || this._order) === "XYZ") {
      this._y = Math.asin(clamp(m13, -1, 1));
      if (Math.abs(m13) < 1 - Base3D.DIRTY_EPSILON) {
        this._x = Math.atan2(-m23, m33);
        this._z = Math.atan2(-m12, m11);
      } else {
        this._x = Math.atan2(m32, m22);
        this._z = 0;
      }
    } else if (order === "YXZ") {
      this._x = Math.asin(-clamp(m23, -1, 1));
      if (Math.abs(m23) < 1 - Base3D.DIRTY_EPSILON) {
        this._y = Math.atan2(m13, m33);
        this._z = Math.atan2(m21, m22);
      } else {
        this._y = Math.atan2(-m31, m11);
        this._z = 0;
      }
    } else if (order === "ZXY") {
      this._x = Math.asin(clamp(m32, -1, 1));
      if (Math.abs(m32) < 1 - Base3D.DIRTY_EPSILON) {
        this._y = Math.atan2(-m31, m33);
        this._z = Math.atan2(-m12, m22);
      } else {
        this._y = 0;
        this._z = Math.atan2(m21, m11);
      }
    } else if (order === "ZYX") {
      this._y = Math.asin(-clamp(m31, -1, 1));
      if (Math.abs(m31) < 1 - Base3D.DIRTY_EPSILON) {
        this._x = Math.atan2(m32, m33);
        this._z = Math.atan2(m21, m11);
      } else {
        this._x = 0;
        this._z = Math.atan2(-m12, m22);
      }
    } else if (order === "YZX") {
      this._z = Math.asin(clamp(m21, -1, 1));
      if (Math.abs(m21) < 1 - Base3D.DIRTY_EPSILON) {
        this._x = Math.atan2(-m23, m22);
        this._y = Math.atan2(-m31, m11);
      } else {
        this._x = 0;
        this._y = Math.atan2(m13, m33);
      }
    } else if (order === "XZY") {
      this._z = Math.asin(-clamp(m12, -1, 1));
      if (Math.abs(m12) < 1 - Base3D.DIRTY_EPSILON) {
        this._x = Math.atan2(m32, m22);
        this._y = Math.atan2(m13, m11);
      } else {
        this._x = Math.atan2(-m23, m33);
        this._y = 0;
      }
    }
    this._order = order;
    if (update !== false) {
      this.onChangeCallback();
    }
    return this;
  }
  setFromQuaternion(q, order, update) {
    let matrix = this.M1 || new Matrix4();
    this.M1 = matrix;
    matrix.makeRotationFromQuaternion(q);
    return this.setFromRotationMatrix(matrix, order, update);
  }
  setFromVector3(v, order) {
    return this.set(v.x, v.y, v.z, order || this._order);
  }
  reorder(newOrder) {
    let q = this.Q1 || new Quaternion();
    this.Q1 = q;
    q.setFromEuler(this);
    return this.setFromQuaternion(q, newOrder);
  }
  lerp(euler, alpha) {
    this._x += (euler._x - this._x) * alpha;
    this._y += (euler._y - this._y) * alpha;
    this._z += (euler._z - this._z) * alpha;
    this.onChangeCallback();
  }
  equals(euler) {
    return euler._x === this._x && euler._y === this._y && euler._z === this._z && euler._order === this._order;
  }
  fromArray(array) {
    this._x = array[0];
    this._y = array[1];
    this._z = array[2];
    if (array[3] !== undefined) {
      this._order = array[3];
    }
    this.onChangeCallback();
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this._x;
    array[offset + 1] = this._y;
    array[offset + 2] = this._z;
    array[offset + 3] = this._order;
    return array;
  }
  toVector3(optionalResult) {
    if (optionalResult) {
      return optionalResult.set(this._x, this._y, this._z);
    } else {
      return new Vector3(this._x, this._y, this._z);
    }
  }
  onChange(callback) {
    this.onChangeCallback = callback;
  }
  onChangeCallback() {}
}
Euler.DefaultOrder = "XYZ";
Euler.RotationOrders = ["XYZ", "YZX", "ZXY", "XZY", "YXZ", "ZYX"];
class Frustum {
  constructor(p0, p1, p2, p3, p4, p5) {
    this.planes = [p0 !== undefined ? p0 : new Plane(), p1 !== undefined ? p1 : new Plane(), p2 !== undefined ? p2 : new Plane(), p3 !== undefined ? p3 : new Plane(), p4 !== undefined ? p4 : new Plane(), p5 !== undefined ? p5 : new Plane()];
  }
  set(p0, p1, p2, p3, p4, p5) {
    let planes = this.planes;
    planes[0].copy(p0);
    planes[1].copy(p1);
    planes[2].copy(p2);
    planes[3].copy(p3);
    planes[4].copy(p4);
    planes[5].copy(p5);
    return this;
  }
  clone() {
    return new Frustum().copy(this);
  }
  copy(frustum) {
    let planes = this.planes;
    for (let index = 0; index < 6; index++) {
      planes[index].copy(frustum.planes[index]);
    }
    return this;
  }
  setFromMatrix(m) {
    let planes = this.planes;
    let me = m.elements;
    let me0 = me[0];
    let me1 = me[1];
    let me2 = me[2];
    let me3 = me[3];
    let me4 = me[4];
    let me5 = me[5];
    let me6 = me[6];
    let me7 = me[7];
    let me8 = me[8];
    let me9 = me[9];
    let me10 = me[10];
    let me11 = me[11];
    let me12 = me[12];
    let me13 = me[13];
    let me14 = me[14];
    let me15 = me[15];
    planes[0].setComponents(me3 - me0, me7 - me4, me11 - me8, me15 - me12).normalize();
    planes[1].setComponents(me3 + me0, me7 + me4, me11 + me8, me15 + me12).normalize();
    planes[2].setComponents(me3 + me1, me7 + me5, me11 + me9, me15 + me13).normalize();
    planes[3].setComponents(me3 - me1, me7 - me5, me11 - me9, me15 - me13).normalize();
    planes[4].setComponents(me3 - me2, me7 - me6, me11 - me10, me15 - me14).normalize();
    planes[5].setComponents(me3 + me2, me7 + me6, me11 + me10, me15 + me14).normalize();
    return this;
  }
  setFromCamera(camera) {
    let matrix = this.M1 || new Matrix4();
    this.M1 = matrix;
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    return this.setFromMatrix(matrix);
  }
  intersectsObject(object, setAsBoolean = true) {
    let sphere = this.S1 || new Sphere();
    this.S1 = sphere;
    let geometry = object.geometry;
    return !!geometry && (geometry.boundingSphere === null && geometry.computeBoundingSphere(), sphere.copy(geometry.boundingSphere).applyMatrix4(object.matrixWorld), this.intersectsSphere(sphere, setAsBoolean));
  }
  intersectsSphere(sphere, setAsBoolean = true) {
    let planes = this.planes;
    let center = sphere.center;
    let negRadius = -sphere.radius;
    let insides = 0;
    for (let index = 0; index < 6; index++) {
      let distance = planes[index].distanceToPoint(center);
      if (distance < negRadius) {
        return !setAsBoolean && -1;
      }
      if (!setAsBoolean && distance >= 0) {
        insides++;
      }
    }
    return !!setAsBoolean || (insides === 6 ? 1 : 0);
  }
  intersectsBox(box) {
    let p1 = this.V1 || new Vector3();
    let p2 = this.V2 || new Vector3();
    this.V1 = p1;
    this.V2 = p2;
    let planes = this.planes;
    for (let index = 0; index < 6; index++) {
      let plane = planes[index];
      p1.x = plane.normal.x > 0 ? box.min.x : box.max.x;
      p2.x = plane.normal.x > 0 ? box.max.x : box.min.x;
      p1.y = plane.normal.y > 0 ? box.min.y : box.max.y;
      p2.y = plane.normal.y > 0 ? box.max.y : box.min.y;
      p1.z = plane.normal.z > 0 ? box.min.z : box.max.z;
      p2.z = plane.normal.z > 0 ? box.max.z : box.min.z;
      let d1 = plane.distanceToPoint(p1);
      let d2 = plane.distanceToPoint(p2);
      if (d1 < 0 && d2 < 0) {
        return false;
      }
    }
    return true;
  }
  containsPoint(point) {
    let planes = this.planes;
    for (let index = 0; index < 6; index++) {
      if (planes[index].distanceToPoint(point) < 0) {
        return false;
      }
    }
    return true;
  }
}
class Line3 {
  constructor(start = new Vector3(), end = new Vector3()) {
    this.start = start;
    this.end = end;
  }
  set(start, end) {
    this.start.copy(start);
    this.end.copy(end);
    return this;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(line) {
    this.start.copy(line.start);
    this.end.copy(line.end);
    return this;
  }
  getCenter(target = new Vector3()) {
    return target.addVectors(this.start, this.end).multiplyScalar(0.5);
  }
  delta(target = new Vector3()) {
    return target.subVectors(this.end, this.start);
  }
  distanceSq() {
    return this.start.distanceToSquared(this.end);
  }
  distance() {
    return this.start.distanceTo(this.end);
  }
  at(parameterT, target = new Vector3()) {
    return this.delta(target).multiplyScalar(parameterT).add(this.start);
  }
  closestPointToPointParameter(point, clampToLine) {
    let startP = this.V1 || new Vector3();
    let startEnd = this.V2 || new Vector3();
    this.V1 = startP;
    this.V2 = startEnd;
    startP.subVectors(point, this.start);
    startEnd.subVectors(this.end, this.start);
    let startEnd2 = startEnd.dot(startEnd);
    let t = startEnd.dot(startP) / startEnd2;
    if (clampToLine) {
      t = Math.clamp(t, 0, 1);
    }
    return t;
  }
  closestPointToPoint(point, clampToLine, target = new Vector3()) {
    let t = this.closestPointToPointParameter(point, clampToLine);
    return this.delta(target).multiplyScalar(t).add(this.start);
  }
  applyMatrix4(matrix) {
    this.start.applyMatrix4(matrix);
    this.end.applyMatrix4(matrix);
    return this;
  }
  equals(line) {
    return line.start.equals(this.start) && line.end.equals(this.end);
  }
}
class Matrix3 {
  constructor() {
    this.elements = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  }
  set(n11, n12, n13, n21, n22, n23, n31, n32, n33) {
    let te = this.elements;
    te[0] = n11;
    te[1] = n21;
    te[2] = n31;
    te[3] = n12;
    te[4] = n22;
    te[5] = n32;
    te[6] = n13;
    te[7] = n23;
    te[8] = n33;
    return this;
  }
  identity() {
    this.set(1, 0, 0, 0, 1, 0, 0, 0, 1);
    return this;
  }
  clone() {
    return new Matrix3().fromArray(this.elements);
  }
  copy(m) {
    let te = this.elements;
    let me = m.elements;
    te[0] = me[0];
    te[1] = me[1];
    te[2] = me[2];
    te[3] = me[3];
    te[4] = me[4];
    te[5] = me[5];
    te[6] = me[6];
    te[7] = me[7];
    te[8] = me[8];
    return this;
  }
  setFromMatrix4(m) {
    let me = m.elements;
    this.set(me[0], me[4], me[8], me[1], me[5], me[9], me[2], me[6], me[10]);
    return this;
  }
  multiply(m) {
    return this.multiplyMatrices(this, m);
  }
  premultiply(m) {
    return this.multiplyMatrices(m, this);
  }
  multiplyMatrices(a, b) {
    let ae = a.elements;
    let be = b.elements;
    let te = this.elements;
    let a11 = ae[0];
    let a12 = ae[3];
    let a13 = ae[6];
    let a21 = ae[1];
    let a22 = ae[4];
    let a23 = ae[7];
    let a31 = ae[2];
    let a32 = ae[5];
    let a33 = ae[8];
    let b11 = be[0];
    let b12 = be[3];
    let b13 = be[6];
    let b21 = be[1];
    let b22 = be[4];
    let b23 = be[7];
    let b31 = be[2];
    let b32 = be[5];
    let b33 = be[8];
    te[0] = a11 * b11 + a12 * b21 + a13 * b31;
    te[3] = a11 * b12 + a12 * b22 + a13 * b32;
    te[6] = a11 * b13 + a12 * b23 + a13 * b33;
    te[1] = a21 * b11 + a22 * b21 + a23 * b31;
    te[4] = a21 * b12 + a22 * b22 + a23 * b32;
    te[7] = a21 * b13 + a22 * b23 + a23 * b33;
    te[2] = a31 * b11 + a32 * b21 + a33 * b31;
    te[5] = a31 * b12 + a32 * b22 + a33 * b32;
    te[8] = a31 * b13 + a32 * b23 + a33 * b33;
    return this;
  }
  multiplyScalar(s) {
    let te = this.elements;
    te[0] *= s;
    te[3] *= s;
    te[6] *= s;
    te[1] *= s;
    te[4] *= s;
    te[7] *= s;
    te[2] *= s;
    te[5] *= s;
    te[8] *= s;
    return this;
  }
  determinant() {
    let te = this.elements;
    let a = te[0];
    let b = te[1];
    let c = te[2];
    let d = te[3];
    let e = te[4];
    let f = te[5];
    let g = te[6];
    let h = te[7];
    let i = te[8];
    return a * e * i - a * f * h - b * d * i + b * f * g + c * d * h - c * e * g;
  }
  getInverse(matrix, throwOnDegenerate) {
    let me = matrix.elements;
    let te = this.elements;
    let n11 = me[0];
    let n21 = me[1];
    let n31 = me[2];
    let n12 = me[3];
    let n22 = me[4];
    let n32 = me[5];
    let n13 = me[6];
    let n23 = me[7];
    let n33 = me[8];
    let t11 = n33 * n22 - n32 * n23;
    let t12 = n32 * n13 - n33 * n12;
    let t13 = n23 * n12 - n22 * n13;
    let det = n11 * t11 + n21 * t12 + n31 * t13;
    if (det === 0) {
      if (throwOnDegenerate === true) {
        throw new Error(".getInverse() can't invert matrix, determinant is 0");
      }
      return this.identity();
    }
    let detInv = 1 / det;
    te[0] = t11 * detInv;
    te[1] = (n31 * n23 - n33 * n21) * detInv;
    te[2] = (n32 * n21 - n31 * n22) * detInv;
    te[3] = t12 * detInv;
    te[4] = (n33 * n11 - n31 * n13) * detInv;
    te[5] = (n31 * n12 - n32 * n11) * detInv;
    te[6] = t13 * detInv;
    te[7] = (n21 * n13 - n23 * n11) * detInv;
    te[8] = (n22 * n11 - n21 * n12) * detInv;
    return this;
  }
  transpose() {
    let tmp;
    let m = this.elements;
    tmp = m[1];
    m[1] = m[3];
    m[3] = tmp;
    tmp = m[2];
    m[2] = m[6];
    m[6] = tmp;
    tmp = m[5];
    m[5] = m[7];
    m[7] = tmp;
    return this;
  }
  getNormalMatrix(matrix4) {
    return this.setFromMatrix4(matrix4).getInverse(this).transpose();
  }
  setUvTransform(tx, ty, sx, sy, rotation, cx, cy) {
    let c = Math.cos(rotation);
    let s = Math.sin(rotation);
    this.set(sx * c, sx * s, -sx * (c * cx + s * cy) + cx + tx, -sy * s, sy * c, -sy * (-s * cx + c * cy) + cy + ty, 0, 0, 1);
  }
  scale(sx, sy) {
    let te = this.elements;
    te[0] *= sx;
    te[3] *= sx;
    te[6] *= sx;
    te[1] *= sy;
    te[4] *= sy;
    te[7] *= sy;
    return this;
  }
  rotate(theta) {
    let c = Math.cos(theta);
    let s = Math.sin(theta);
    let te = this.elements;
    let a11 = te[0];
    let a12 = te[3];
    let a13 = te[6];
    let a21 = te[1];
    let a22 = te[4];
    let a23 = te[7];
    te[0] = c * a11 + s * a21;
    te[3] = c * a12 + s * a22;
    te[6] = c * a13 + s * a23;
    te[1] = -s * a11 + c * a21;
    te[4] = -s * a12 + c * a22;
    te[7] = -s * a13 + c * a23;
    return this;
  }
  translate(tx, ty) {
    let te = this.elements;
    te[0] += tx * te[2];
    te[3] += tx * te[5];
    te[6] += tx * te[8];
    te[1] += ty * te[2];
    te[4] += ty * te[5];
    te[7] += ty * te[8];
    return this;
  }
  equals(matrix) {
    let te = this.elements;
    let me = matrix.elements;
    for (let index = 0; index < 9; index++) {
      if (te[index] !== me[index]) {
        return false;
      }
    }
    return true;
  }
  fromArray(array, offset = 0) {
    for (let index = 0; index < 9; index++) {
      this.elements[index] = array[index + offset];
    }
    return this;
  }
  toArray(array = [], offset = 0) {
    let te = this.elements;
    array[offset] = te[0];
    array[offset + 1] = te[1];
    array[offset + 2] = te[2];
    array[offset + 3] = te[3];
    array[offset + 4] = te[4];
    array[offset + 5] = te[5];
    array[offset + 6] = te[6];
    array[offset + 7] = te[7];
    array[offset + 8] = te[8];
    return array;
  }
  applyToBufferAttribute(attribute) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    for (let index = 0, l = attribute.count; index < l; index++) {
      v1.x = attribute.array[index * 3 + 0];
      v1.y = attribute.array[index * 3 + 1];
      v1.z = attribute.array[index * 3 + 2];
      v1.applyMatrix3(this);
      attribute.array[index * 3 + 0] = v1.x;
      attribute.array[index * 3 + 1] = v1.y;
      attribute.array[index * 3 + 2] = v1.z;
    }
    return attribute;
  }
}
class Matrix4 {
  constructor() {
    if (Matrix4.allocate) {
      Matrix4.allocate(this);
    } else {
      this.elements = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    }
  }
  set(n11, n12, n13, n14, n21, n22, n23, n24, n31, n32, n33, n34, n41, n42, n43, n44) {
    let te = this.elements;
    te[0] = n11;
    te[4] = n12;
    te[8] = n13;
    te[12] = n14;
    te[1] = n21;
    te[5] = n22;
    te[9] = n23;
    te[13] = n24;
    te[2] = n31;
    te[6] = n32;
    te[10] = n33;
    te[14] = n34;
    te[3] = n41;
    te[7] = n42;
    te[11] = n43;
    te[15] = n44;
    return this;
  }
  identity() {
    this.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    return this;
  }
  clone() {
    return new Matrix4().fromArray(this.elements);
  }
  copy(m) {
    let te = this.elements;
    let me = m.elements;
    te[0] = me[0];
    te[1] = me[1];
    te[2] = me[2];
    te[3] = me[3];
    te[4] = me[4];
    te[5] = me[5];
    te[6] = me[6];
    te[7] = me[7];
    te[8] = me[8];
    te[9] = me[9];
    te[10] = me[10];
    te[11] = me[11];
    te[12] = me[12];
    te[13] = me[13];
    te[14] = me[14];
    te[15] = me[15];
    return this;
  }
  copyPosition(m) {
    let te = this.elements;
    let me = m.elements;
    te[12] = me[12];
    te[13] = me[13];
    te[14] = me[14];
    return this;
  }
  extractBasis(xAxis, yAxis, zAxis) {
    xAxis.setFromMatrixColumn(this, 0);
    yAxis.setFromMatrixColumn(this, 1);
    zAxis.setFromMatrixColumn(this, 2);
    return this;
  }
  makeBasis(xAxis, yAxis, zAxis) {
    this.set(xAxis.x, yAxis.x, zAxis.x, 0, xAxis.y, yAxis.y, zAxis.y, 0, xAxis.z, yAxis.z, zAxis.z, 0, 0, 0, 0, 1);
    return this;
  }
  extractRotation(m) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    let te = this.elements;
    let me = m.elements;
    let scaleX = 1 / v1.setFromMatrixColumn(m, 0).length();
    let scaleY = 1 / v1.setFromMatrixColumn(m, 1).length();
    let scaleZ = 1 / v1.setFromMatrixColumn(m, 2).length();
    te[0] = me[0] * scaleX;
    te[1] = me[1] * scaleX;
    te[2] = me[2] * scaleX;
    te[4] = me[4] * scaleY;
    te[5] = me[5] * scaleY;
    te[6] = me[6] * scaleY;
    te[8] = me[8] * scaleZ;
    te[9] = me[9] * scaleZ;
    te[10] = me[10] * scaleZ;
    return this;
  }
  makeRotationFromEuler(euler) {
    let te = this.elements;
    let x = euler.x;
    let y = euler.y;
    let z = euler.z;
    let a = Math.cos(x);
    let b = Math.sin(x);
    let c = Math.cos(y);
    let d = Math.sin(y);
    let e = Math.cos(z);
    let f = Math.sin(z);
    if (euler.order === "XYZ") {
      let ae = a * e;
      let af = a * f;
      let be = b * e;
      let bf = b * f;
      te[0] = c * e;
      te[4] = -c * f;
      te[8] = d;
      te[1] = af + be * d;
      te[5] = ae - bf * d;
      te[9] = -b * c;
      te[2] = bf - ae * d;
      te[6] = be + af * d;
      te[10] = a * c;
    } else if (euler.order === "YXZ") {
      let ce = c * e;
      let cf = c * f;
      let de = d * e;
      let df = d * f;
      te[0] = ce + df * b;
      te[4] = de * b - cf;
      te[8] = a * d;
      te[1] = a * f;
      te[5] = a * e;
      te[9] = -b;
      te[2] = cf * b - de;
      te[6] = df + ce * b;
      te[10] = a * c;
    } else if (euler.order === "ZXY") {
      let ce = c * e;
      let cf = c * f;
      let de = d * e;
      let df = d * f;
      te[0] = ce - df * b;
      te[4] = -a * f;
      te[8] = de + cf * b;
      te[1] = cf + de * b;
      te[5] = a * e;
      te[9] = df - ce * b;
      te[2] = -a * d;
      te[6] = b;
      te[10] = a * c;
    } else if (euler.order === "ZYX") {
      let ae = a * e;
      let af = a * f;
      let be = b * e;
      let bf = b * f;
      te[0] = c * e;
      te[4] = be * d - af;
      te[8] = ae * d + bf;
      te[1] = c * f;
      te[5] = bf * d + ae;
      te[9] = af * d - be;
      te[2] = -d;
      te[6] = b * c;
      te[10] = a * c;
    } else if (euler.order === "YZX") {
      let ac = a * c;
      let ad = a * d;
      let bc = b * c;
      let bd = b * d;
      te[0] = c * e;
      te[4] = bd - ac * f;
      te[8] = bc * f + ad;
      te[1] = f;
      te[5] = a * e;
      te[9] = -b * e;
      te[2] = -d * e;
      te[6] = ad * f + bc;
      te[10] = ac - bd * f;
    } else if (euler.order === "XZY") {
      let ac = a * c;
      let ad = a * d;
      let bc = b * c;
      let bd = b * d;
      te[0] = c * e;
      te[4] = -f;
      te[8] = d * e;
      te[1] = ac * f + bd;
      te[5] = a * e;
      te[9] = ad * f - bc;
      te[2] = bc * f - ad;
      te[6] = b * e;
      te[10] = bd * f + ac;
    }
    te[3] = 0;
    te[7] = 0;
    te[11] = 0;
    te[12] = 0;
    te[13] = 0;
    te[14] = 0;
    te[15] = 1;
    return this;
  }
  makeRotationFromQuaternion(q) {
    let te = this.elements;
    let x = q._x;
    let y = q._y;
    let z = q._z;
    let w = q._w;
    let x2 = x + x;
    let y2 = y + y;
    let z2 = z + z;
    let xx = x * x2;
    let xy = x * y2;
    let xz = x * z2;
    let yy = y * y2;
    let yz = y * z2;
    let zz = z * z2;
    let wx = w * x2;
    let wy = w * y2;
    let wz = w * z2;
    te[0] = 1 - (yy + zz);
    te[4] = xy - wz;
    te[8] = xz + wy;
    te[1] = xy + wz;
    te[5] = 1 - (xx + zz);
    te[9] = yz - wx;
    te[2] = xz - wy;
    te[6] = yz + wx;
    te[10] = 1 - (xx + yy);
    te[3] = 0;
    te[7] = 0;
    te[11] = 0;
    te[12] = 0;
    te[13] = 0;
    te[14] = 0;
    te[15] = 1;
    return this;
  }
  lookAt(eye, target, up) {
    let x = this.V1 || new Vector3();
    let y = this.V2 || new Vector3();
    let z = this.V3 || new Vector3();
    this.V1 = x;
    this.V2 = y;
    this.V3 = z;
    let te = this.elements;
    z.subVectors(eye, target);
    if (z.lengthSq() === 0) {
      z.z = 1;
    }
    z.normalize();
    x.crossVectors(up, z);
    if (x.lengthSq() === 0) {
      if (Math.abs(up.z) === 1) {
        z.x += 0.0001;
      } else {
        z.z += 0.0001;
      }
      z.normalize();
      x.crossVectors(up, z);
    }
    x.normalize();
    y.crossVectors(z, x);
    te[0] = x.x;
    te[4] = y.x;
    te[8] = z.x;
    te[1] = x.y;
    te[5] = y.y;
    te[9] = z.y;
    te[2] = x.z;
    te[6] = y.z;
    te[10] = z.z;
    return this;
  }
  multiply(m) {
    return this.multiplyMatrices(this, m);
  }
  premultiply(m) {
    return this.multiplyMatrices(m, this);
  }
  multiplyMatrices(ae, be) {
    if (MatrixWasm.multiply) {
      MatrixWasm.multiply(ae, be, this);
      return this;
    }
    let a = ae.elements;
    let b = be.elements;
    let out = this.elements;
    let a00 = a[0];
    let a01 = a[1];
    let a02 = a[2];
    let a03 = a[3];
    let a10 = a[4];
    let a11 = a[5];
    let a12 = a[6];
    let a13 = a[7];
    let a20 = a[8];
    let a21 = a[9];
    let a22 = a[10];
    let a23 = a[11];
    let a30 = a[12];
    let a31 = a[13];
    let a32 = a[14];
    let a33 = a[15];
    let b0 = b[0];
    let b1 = b[1];
    let b2 = b[2];
    let b3 = b[3];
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
    return this;
  }
  multiplyScalar(s) {
    let te = this.elements;
    te[0] *= s;
    te[4] *= s;
    te[8] *= s;
    te[12] *= s;
    te[1] *= s;
    te[5] *= s;
    te[9] *= s;
    te[13] *= s;
    te[2] *= s;
    te[6] *= s;
    te[10] *= s;
    te[14] *= s;
    te[3] *= s;
    te[7] *= s;
    te[11] *= s;
    te[15] *= s;
    return this;
  }
  determinant() {
    let te = this.elements;
    let n11 = te[0];
    let n12 = te[4];
    let n13 = te[8];
    let n14 = te[12];
    let n21 = te[1];
    let n22 = te[5];
    let n23 = te[9];
    let n24 = te[13];
    let n31 = te[2];
    let n32 = te[6];
    let n33 = te[10];
    let n34 = te[14];
    return te[3] * (+n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34) + te[7] * (+n11 * n23 * n34 - n11 * n24 * n33 + n14 * n21 * n33 - n13 * n21 * n34 + n13 * n24 * n31 - n14 * n23 * n31) + te[11] * (+n11 * n24 * n32 - n11 * n22 * n34 - n14 * n21 * n32 + n12 * n21 * n34 + n14 * n22 * n31 - n12 * n24 * n31) + te[15] * (-n13 * n22 * n31 - n11 * n23 * n32 + n11 * n22 * n33 + n13 * n21 * n32 - n12 * n21 * n33 + n12 * n23 * n31);
  }
  transpose() {
    let tmp;
    let te = this.elements;
    tmp = te[1];
    te[1] = te[4];
    te[4] = tmp;
    tmp = te[2];
    te[2] = te[8];
    te[8] = tmp;
    tmp = te[6];
    te[6] = te[9];
    te[9] = tmp;
    tmp = te[3];
    te[3] = te[12];
    te[12] = tmp;
    tmp = te[7];
    te[7] = te[13];
    te[13] = tmp;
    tmp = te[11];
    te[11] = te[14];
    te[14] = tmp;
    return this;
  }
  setPosition(v) {
    let te = this.elements;
    te[12] = v.x;
    te[13] = v.y;
    te[14] = v.z;
    return this;
  }
  getInverse(m, throwOnDegenerate) {
    if (MatrixWasm.getInverse) {
      MatrixWasm.getInverse(this, m);
      return this;
    }
    let te = this.elements;
    let me = m.elements;
    let n11 = me[0];
    let n21 = me[1];
    let n31 = me[2];
    let n41 = me[3];
    let n12 = me[4];
    let n22 = me[5];
    let n32 = me[6];
    let n42 = me[7];
    let n13 = me[8];
    let n23 = me[9];
    let n33 = me[10];
    let n43 = me[11];
    let n14 = me[12];
    let n24 = me[13];
    let n34 = me[14];
    let n44 = me[15];
    let t11 = n23 * n34 * n42 - n24 * n33 * n42 + n24 * n32 * n43 - n22 * n34 * n43 - n23 * n32 * n44 + n22 * n33 * n44;
    let t12 = n14 * n33 * n42 - n13 * n34 * n42 - n14 * n32 * n43 + n12 * n34 * n43 + n13 * n32 * n44 - n12 * n33 * n44;
    let t13 = n13 * n24 * n42 - n14 * n23 * n42 + n14 * n22 * n43 - n12 * n24 * n43 - n13 * n22 * n44 + n12 * n23 * n44;
    let t14 = n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34;
    let det = n11 * t11 + n21 * t12 + n31 * t13 + n41 * t14;
    if (det === 0) {
      te[0] = te[5] = te[10] = te[15] = 1;
      te[1] = te[2] = te[3] = te[4] = te[6] = te[7] = te[8] = te[9] = te[11] = te[12] = te[13] = te[14] = 0;
      return this;
    }
    let detInv = 1 / det;
    te[0] = t11 * detInv;
    te[1] = (n24 * n33 * n41 - n23 * n34 * n41 - n24 * n31 * n43 + n21 * n34 * n43 + n23 * n31 * n44 - n21 * n33 * n44) * detInv;
    te[2] = (n22 * n34 * n41 - n24 * n32 * n41 + n24 * n31 * n42 - n21 * n34 * n42 - n22 * n31 * n44 + n21 * n32 * n44) * detInv;
    te[3] = (n23 * n32 * n41 - n22 * n33 * n41 - n23 * n31 * n42 + n21 * n33 * n42 + n22 * n31 * n43 - n21 * n32 * n43) * detInv;
    te[4] = t12 * detInv;
    te[5] = (n13 * n34 * n41 - n14 * n33 * n41 + n14 * n31 * n43 - n11 * n34 * n43 - n13 * n31 * n44 + n11 * n33 * n44) * detInv;
    te[6] = (n14 * n32 * n41 - n12 * n34 * n41 - n14 * n31 * n42 + n11 * n34 * n42 + n12 * n31 * n44 - n11 * n32 * n44) * detInv;
    te[7] = (n12 * n33 * n41 - n13 * n32 * n41 + n13 * n31 * n42 - n11 * n33 * n42 - n12 * n31 * n43 + n11 * n32 * n43) * detInv;
    te[8] = t13 * detInv;
    te[9] = (n14 * n23 * n41 - n13 * n24 * n41 - n14 * n21 * n43 + n11 * n24 * n43 + n13 * n21 * n44 - n11 * n23 * n44) * detInv;
    te[10] = (n12 * n24 * n41 - n14 * n22 * n41 + n14 * n21 * n42 - n11 * n24 * n42 - n12 * n21 * n44 + n11 * n22 * n44) * detInv;
    te[11] = (n13 * n22 * n41 - n12 * n23 * n41 - n13 * n21 * n42 + n11 * n23 * n42 + n12 * n21 * n43 - n11 * n22 * n43) * detInv;
    te[12] = t14 * detInv;
    te[13] = (n13 * n24 * n31 - n14 * n23 * n31 + n14 * n21 * n33 - n11 * n24 * n33 - n13 * n21 * n34 + n11 * n23 * n34) * detInv;
    te[14] = (n14 * n22 * n31 - n12 * n24 * n31 - n14 * n21 * n32 + n11 * n24 * n32 + n12 * n21 * n34 - n11 * n22 * n34) * detInv;
    te[15] = (n12 * n23 * n31 - n13 * n22 * n31 + n13 * n21 * n32 - n11 * n23 * n32 - n12 * n21 * n33 + n11 * n22 * n33) * detInv;
    return this;
  }
  invert() {
    const te = this.elements;
    const n11 = te[0];
    const n21 = te[1];
    const n31 = te[2];
    const n41 = te[3];
    const n12 = te[4];
    const n22 = te[5];
    const n32 = te[6];
    const n42 = te[7];
    const n13 = te[8];
    const n23 = te[9];
    const n33 = te[10];
    const n43 = te[11];
    const n14 = te[12];
    const n24 = te[13];
    const n34 = te[14];
    const n44 = te[15];
    const t11 = n23 * n34 * n42 - n24 * n33 * n42 + n24 * n32 * n43 - n22 * n34 * n43 - n23 * n32 * n44 + n22 * n33 * n44;
    const t12 = n14 * n33 * n42 - n13 * n34 * n42 - n14 * n32 * n43 + n12 * n34 * n43 + n13 * n32 * n44 - n12 * n33 * n44;
    const t13 = n13 * n24 * n42 - n14 * n23 * n42 + n14 * n22 * n43 - n12 * n24 * n43 - n13 * n22 * n44 + n12 * n23 * n44;
    const t14 = n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34;
    const det = n11 * t11 + n21 * t12 + n31 * t13 + n41 * t14;
    if (det === 0) {
      return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
    const detInv = 1 / det;
    te[0] = t11 * detInv;
    te[1] = (n24 * n33 * n41 - n23 * n34 * n41 - n24 * n31 * n43 + n21 * n34 * n43 + n23 * n31 * n44 - n21 * n33 * n44) * detInv;
    te[2] = (n22 * n34 * n41 - n24 * n32 * n41 + n24 * n31 * n42 - n21 * n34 * n42 - n22 * n31 * n44 + n21 * n32 * n44) * detInv;
    te[3] = (n23 * n32 * n41 - n22 * n33 * n41 - n23 * n31 * n42 + n21 * n33 * n42 + n22 * n31 * n43 - n21 * n32 * n43) * detInv;
    te[4] = t12 * detInv;
    te[5] = (n13 * n34 * n41 - n14 * n33 * n41 + n14 * n31 * n43 - n11 * n34 * n43 - n13 * n31 * n44 + n11 * n33 * n44) * detInv;
    te[6] = (n14 * n32 * n41 - n12 * n34 * n41 - n14 * n31 * n42 + n11 * n34 * n42 + n12 * n31 * n44 - n11 * n32 * n44) * detInv;
    te[7] = (n12 * n33 * n41 - n13 * n32 * n41 + n13 * n31 * n42 - n11 * n33 * n42 - n12 * n31 * n43 + n11 * n32 * n43) * detInv;
    te[8] = t13 * detInv;
    te[9] = (n14 * n23 * n41 - n13 * n24 * n41 - n14 * n21 * n43 + n11 * n24 * n43 + n13 * n21 * n44 - n11 * n23 * n44) * detInv;
    te[10] = (n12 * n24 * n41 - n14 * n22 * n41 + n14 * n21 * n42 - n11 * n24 * n42 - n12 * n21 * n44 + n11 * n22 * n44) * detInv;
    te[11] = (n13 * n22 * n41 - n12 * n23 * n41 - n13 * n21 * n42 + n11 * n23 * n42 + n12 * n21 * n43 - n11 * n22 * n43) * detInv;
    te[12] = t14 * detInv;
    te[13] = (n13 * n24 * n31 - n14 * n23 * n31 + n14 * n21 * n33 - n11 * n24 * n33 - n13 * n21 * n34 + n11 * n23 * n34) * detInv;
    te[14] = (n14 * n22 * n31 - n12 * n24 * n31 - n14 * n21 * n32 + n11 * n24 * n32 + n12 * n21 * n34 - n11 * n22 * n34) * detInv;
    te[15] = (n12 * n23 * n31 - n13 * n22 * n31 + n13 * n21 * n32 - n11 * n23 * n32 - n12 * n21 * n33 + n11 * n22 * n33) * detInv;
    return this;
  }
  scale(v) {
    let te = this.elements;
    let x = v.x;
    let y = v.y;
    let z = v.z;
    te[0] *= x;
    te[4] *= y;
    te[8] *= z;
    te[1] *= x;
    te[5] *= y;
    te[9] *= z;
    te[2] *= x;
    te[6] *= y;
    te[10] *= z;
    te[3] *= x;
    te[7] *= y;
    te[11] *= z;
    return this;
  }
  getMaxScaleOnAxis() {
    let te = this.elements;
    let scaleXSq = te[0] * te[0] + te[1] * te[1] + te[2] * te[2];
    let scaleYSq = te[4] * te[4] + te[5] * te[5] + te[6] * te[6];
    let scaleZSq = te[8] * te[8] + te[9] * te[9] + te[10] * te[10];
    return Math.sqrt(Math.max(scaleXSq, scaleYSq, scaleZSq));
  }
  makeTranslation(x, y, z) {
    this.set(1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1);
    return this;
  }
  makeRotationX(theta) {
    let c = Math.cos(theta);
    let s = Math.sin(theta);
    this.set(1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1);
    return this;
  }
  makeRotationY(theta) {
    let c = Math.cos(theta);
    let s = Math.sin(theta);
    this.set(c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1);
    return this;
  }
  makeRotationZ(theta) {
    let c = Math.cos(theta);
    let s = Math.sin(theta);
    this.set(c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    return this;
  }
  makeRotationAxis(axis, angle) {
    let c = Math.cos(angle);
    let s = Math.sin(angle);
    let t = 1 - c;
    let x = axis.x;
    let y = axis.y;
    let z = axis.z;
    let tx = t * x;
    let ty = t * y;
    this.set(tx * x + c, tx * y - s * z, tx * z + s * y, 0, tx * y + s * z, ty * y + c, ty * z - s * x, 0, tx * z - s * y, ty * z + s * x, t * z * z + c, 0, 0, 0, 0, 1);
    return this;
  }
  makeScale(x, y, z) {
    this.set(x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1);
    return this;
  }
  makeShear(x, y, z) {
    this.set(1, y, z, 0, x, 1, z, 0, x, y, 1, 0, 0, 0, 0, 1);
    return this;
  }
  compose(position, quaternion, scale) {
    this.makeRotationFromQuaternion(quaternion);
    this.scale(scale);
    this.setPosition(position);
    return this;
  }
  decompose(position, quaternion, scale) {
    let vector = this.V1 || new Vector3();
    this.V1 = vector;
    let matrix = this.M1 || new Matrix4();
    this.M1 = matrix;
    let te = this.elements;
    let sx = vector.set(te[0], te[1], te[2]).length();
    let sy = vector.set(te[4], te[5], te[6]).length();
    let sz = vector.set(te[8], te[9], te[10]).length();
    if (this.determinant() < 0) {
      sx = -sx;
    }
    position.x = te[12];
    position.y = te[13];
    position.z = te[14];
    matrix.copy(this);
    let invSX = 1 / sx;
    let invSY = 1 / sy;
    let invSZ = 1 / sz;
    matrix.elements[0] *= invSX;
    matrix.elements[1] *= invSX;
    matrix.elements[2] *= invSX;
    matrix.elements[4] *= invSY;
    matrix.elements[5] *= invSY;
    matrix.elements[6] *= invSY;
    matrix.elements[8] *= invSZ;
    matrix.elements[9] *= invSZ;
    matrix.elements[10] *= invSZ;
    quaternion.setFromRotationMatrix(matrix);
    scale.x = sx;
    scale.y = sy;
    scale.z = sz;
    return this;
  }
  makePerspective(left, right, top, bottom, near, far) {
    let te = this.elements;
    let x = near * 2 / (right - left);
    let y = near * 2 / (top - bottom);
    let a = (right + left) / (right - left);
    let b = (top + bottom) / (top - bottom);
    let c = -(far + near) / (far - near);
    let d = far * -2 * near / (far - near);
    te[0] = x;
    te[4] = 0;
    te[8] = a;
    te[12] = 0;
    te[1] = 0;
    te[5] = y;
    te[9] = b;
    te[13] = 0;
    te[2] = 0;
    te[6] = 0;
    te[10] = c;
    te[14] = d;
    te[3] = 0;
    te[7] = 0;
    te[11] = -1;
    te[15] = 0;
    return this;
  }
  makeOrthographic(left, right, top, bottom, near, far) {
    let te = this.elements;
    let w = 1 / (right - left);
    let h = 1 / (top - bottom);
    let p = 1 / (far - near);
    let x = (right + left) * w;
    let y = (top + bottom) * h;
    let z = (far + near) * p;
    te[0] = w * 2;
    te[4] = 0;
    te[8] = 0;
    te[12] = -x;
    te[1] = 0;
    te[5] = h * 2;
    te[9] = 0;
    te[13] = -y;
    te[2] = 0;
    te[6] = 0;
    te[10] = p * -2;
    te[14] = -z;
    te[3] = 0;
    te[7] = 0;
    te[11] = 0;
    te[15] = 1;
    return this;
  }
  equals(matrix) {
    let te = this.elements;
    let me = matrix.elements;
    return te[0] == me[0] && te[1] == me[1] && te[2] == me[2] && te[3] == me[3] && te[4] == me[4] && te[5] == me[5] && te[6] == me[6] && te[7] == me[7] && te[8] == me[8] && te[9] == me[9] && te[10] == me[10] && te[11] == me[11] && te[12] == me[12] && te[13] == me[13] && te[14] == me[14] && te[15] == me[15];
  }
  fromArray(array, offset = 0) {
    let te = this.elements;
    te[0] = array[0 + offset];
    te[1] = array[1 + offset];
    te[2] = array[2 + offset];
    te[3] = array[3 + offset];
    te[4] = array[4 + offset];
    te[5] = array[5 + offset];
    te[6] = array[6 + offset];
    te[7] = array[7 + offset];
    te[8] = array[8 + offset];
    te[9] = array[9 + offset];
    te[10] = array[10 + offset];
    te[11] = array[11 + offset];
    te[12] = array[12 + offset];
    te[13] = array[13 + offset];
    te[14] = array[14 + offset];
    te[15] = array[15 + offset];
    return this;
  }
  toArray(array = [], offset = 0) {
    let te = this.elements;
    array[offset] = te[0];
    array[offset + 1] = te[1];
    array[offset + 2] = te[2];
    array[offset + 3] = te[3];
    array[offset + 4] = te[4];
    array[offset + 5] = te[5];
    array[offset + 6] = te[6];
    array[offset + 7] = te[7];
    array[offset + 8] = te[8];
    array[offset + 9] = te[9];
    array[offset + 10] = te[10];
    array[offset + 11] = te[11];
    array[offset + 12] = te[12];
    array[offset + 13] = te[13];
    array[offset + 14] = te[14];
    array[offset + 15] = te[15];
    return array;
  }
  applyToBufferAttribute(attribute) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    for (let index = 0, l = attribute.count; index < l; index++) {
      v1.x = attribute.array[index * 3 + 0];
      v1.y = attribute.array[index * 3 + 1];
      v1.z = attribute.array[index * 3 + 2];
      v1.applyMatrix4(this);
      attribute.array[index * 3 + 0] = v1.x;
      attribute.array[index * 3 + 1] = v1.y;
      attribute.array[index * 3 + 2] = v1.z;
    }
    return attribute;
  }
  isIdentity() {
    let te = this.elements;
    return te[0] == 1 && te[1] == 0 && te[2] == 0 && te[3] == 0 && te[4] == 0 && te[5] == 1 && te[6] == 0 && te[7] == 0 && te[8] == 0 && te[9] == 0 && te[10] == 1 && te[11] == 0 && te[12] == 0 && te[13] == 0 && te[14] == 0 && te[15] == 1;
  }
}
Matrix4.allocate = ref => {
  MatrixWasm.allocate(ref);
};
class Plane {
  constructor(normal, constant) {
    this.normal = normal !== undefined ? normal : new Vector3(1, 0, 0);
    this.constant = constant !== undefined ? constant : 0;
  }
  set(normal, constant) {
    this.normal.copy(normal);
    this.constant = constant;
    return this;
  }
  setComponents(x, y, z, w) {
    this.normal.set(x, y, z);
    this.constant = w;
    return this;
  }
  setFromNormalAndCoplanarPoint(normal, point) {
    this.normal.copy(normal);
    this.constant = -point.dot(this.normal);
    return this;
  }
  setFromCoplanarPoints(a, b, c) {
    let v1 = this.V1 || new Vector3();
    let v2 = this.V2 || new Vector3();
    this.V1 = v1;
    this.V2 = v2;
    var normal = v1.subVectors(c, b).cross(v2.subVectors(a, b)).normalize();
    this.setFromNormalAndCoplanarPoint(normal, a);
    return this;
  }
  clone() {
    return new Plane().copy(this);
  }
  copy(plane) {
    this.normal.copy(plane.normal);
    this.constant = plane.constant;
    return this;
  }
  normalize() {
    var inverseNormalLength = 1 / this.normal.length();
    this.normal.multiplyScalar(inverseNormalLength);
    this.constant *= inverseNormalLength;
    return this;
  }
  negate() {
    this.constant *= -1;
    this.normal.negate();
    return this;
  }
  distanceToPoint(point) {
    return this.normal.dot(point) + this.constant;
  }
  distanceToSphere(sphere) {
    return this.distanceToPoint(sphere.center) - sphere.radius;
  }
  projectPoint(point, target) {
    return target.copy(this.normal).multiplyScalar(-this.distanceToPoint(point)).add(point);
  }
  intersectLine(line, target) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    var direction = line.delta(v1);
    var denominator = this.normal.dot(direction);
    if (denominator === 0) {
      if (this.distanceToPoint(line.start) === 0) {
        return target.copy(line.start);
      } else {
        return undefined;
      }
    }
    var t = -(line.start.dot(this.normal) + this.constant) / denominator;
    if (t < 0 || t > 1) {
      return undefined;
    } else {
      return target.copy(direction).multiplyScalar(t).add(line.start);
    }
  }
  intersectsLine(line) {
    var startSign = this.distanceToPoint(line.start);
    var endSign = this.distanceToPoint(line.end);
    return startSign < 0 && endSign > 0 || endSign < 0 && startSign > 0;
  }
  intersectsBox(box) {
    return box.intersectsPlane(this);
  }
  intersectsSphere(sphere) {
    return sphere.intersectsPlane(this);
  }
  coplanarPoint(target) {
    return target.copy(this.normal).multiplyScalar(-this.constant);
  }
  applyMatrix4(matrix, optionalNormalMatrix) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    let m1 = this.M1 || new Matrix3();
    this.M1 = m1;
    var normalMatrix = optionalNormalMatrix || m1.getNormalMatrix(matrix);
    var referencePoint = this.coplanarPoint(v1).applyMatrix4(matrix);
    var normal = this.normal.applyMatrix3(normalMatrix).normalize();
    this.constant = -referencePoint.dot(normal);
    return this;
  }
  translate(offset) {
    this.constant -= offset.dot(this.normal);
    return this;
  }
  equals(plane) {
    return plane.normal.equals(this.normal) && plane.constant === this.constant;
  }
}
class Quaternion {
  constructor(x, y, z, w) {
    this._x = x || 0;
    this._y = y || 0;
    this._z = z || 0;
    this._w = w !== undefined ? w : 1;
    this.isQuaternion = true;
  }
  get x() {
    return this._x;
  }
  set x(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Quaternion::NaN");
    }
    let dirty = Math.abs(this._x - v) > Base3D.DIRTY_EPSILON;
    this._x = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  get y() {
    return this._y;
  }
  set y(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Quaternion::NaN");
    }
    let dirty = Math.abs(this._y - v) > Base3D.DIRTY_EPSILON;
    this._y = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  get z() {
    return this._z;
  }
  set z(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Quaternion::NaN");
    }
    let dirty = Math.abs(this._z - v) > Base3D.DIRTY_EPSILON;
    this._z = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  get w() {
    return this._w;
  }
  set w(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Quaternion::NaN");
    }
    let dirty = Math.abs(this._w - v) > Base3D.DIRTY_EPSILON;
    this._w = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  clone() {
    return new Quaternion(this._x, this._y, this._z, this._w);
  }
  copy(quaternion) {
    const abs = Math.abs;
    let dirty = abs(this._x - quaternion.x) > Base3D.DIRTY_EPSILON || abs(this._y - quaternion.y) > Base3D.DIRTY_EPSILON || abs(this._z - quaternion.z) > Base3D.DIRTY_EPSILON || abs(this._w - quaternion.w) > Base3D.DIRTY_EPSILON;
    this._x = quaternion.x;
    this._y = quaternion.y;
    this._z = quaternion.z;
    this._w = quaternion.w;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  set(x, y, z, w) {
    const abs = Math.abs;
    let dirty = abs(this._x - x) > Base3D.DIRTY_EPSILON || abs(this._y - y) > Base3D.DIRTY_EPSILON || abs(this._z - z) > Base3D.DIRTY_EPSILON || abs(this._w - w) > Base3D.DIRTY_EPSILON;
    this._x = x;
    this._y = y;
    this._z = z;
    this._w = w;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  setFromEuler(euler, update) {
    let x = euler._x;
    let y = euler._y;
    let z = euler._z;
    let order = euler.order;
    let cos = Math.cos;
    let sin = Math.sin;
    let c1 = cos(x / 2);
    let c2 = cos(y / 2);
    let c3 = cos(z / 2);
    let s1 = sin(x / 2);
    let s2 = sin(y / 2);
    let s3 = sin(z / 2);
    if (order === "XYZ") {
      this._x = s1 * c2 * c3 + c1 * s2 * s3;
      this._y = c1 * s2 * c3 - s1 * c2 * s3;
      this._z = c1 * c2 * s3 + s1 * s2 * c3;
      this._w = c1 * c2 * c3 - s1 * s2 * s3;
    } else if (order === "YXZ") {
      this._x = s1 * c2 * c3 + c1 * s2 * s3;
      this._y = c1 * s2 * c3 - s1 * c2 * s3;
      this._z = c1 * c2 * s3 - s1 * s2 * c3;
      this._w = c1 * c2 * c3 + s1 * s2 * s3;
    } else if (order === "ZXY") {
      this._x = s1 * c2 * c3 - c1 * s2 * s3;
      this._y = c1 * s2 * c3 + s1 * c2 * s3;
      this._z = c1 * c2 * s3 + s1 * s2 * c3;
      this._w = c1 * c2 * c3 - s1 * s2 * s3;
    } else if (order === "ZYX") {
      this._x = s1 * c2 * c3 - c1 * s2 * s3;
      this._y = c1 * s2 * c3 + s1 * c2 * s3;
      this._z = c1 * c2 * s3 - s1 * s2 * c3;
      this._w = c1 * c2 * c3 + s1 * s2 * s3;
    } else if (order === "YZX") {
      this._x = s1 * c2 * c3 + c1 * s2 * s3;
      this._y = c1 * s2 * c3 + s1 * c2 * s3;
      this._z = c1 * c2 * s3 - s1 * s2 * c3;
      this._w = c1 * c2 * c3 - s1 * s2 * s3;
    } else if (order === "XZY") {
      this._x = s1 * c2 * c3 - c1 * s2 * s3;
      this._y = c1 * s2 * c3 - s1 * c2 * s3;
      this._z = c1 * c2 * s3 + s1 * s2 * c3;
      this._w = c1 * c2 * c3 + s1 * s2 * s3;
    }
    if (update !== false) {
      this.onChangeCallback();
    }
    return this;
  }
  setFromAxisAngle(axis, angle) {
    let halfAngle = angle / 2;
    let s = Math.sin(halfAngle);
    this._x = axis.x * s;
    this._y = axis.y * s;
    this._z = axis.z * s;
    this._w = Math.cos(halfAngle);
    this.onChangeCallback();
    return this;
  }
  setFromRotationMatrix(m) {
    let s;
    let te = m.elements;
    let m11 = te[0];
    let m12 = te[4];
    let m13 = te[8];
    let m21 = te[1];
    let m22 = te[5];
    let m23 = te[9];
    let m31 = te[2];
    let m32 = te[6];
    let m33 = te[10];
    let trace = m11 + m22 + m33;
    if (trace > 0) {
      s = 0.5 / Math.sqrt(trace + 1);
      this._w = 0.25 / s;
      this._x = (m32 - m23) * s;
      this._y = (m13 - m31) * s;
      this._z = (m21 - m12) * s;
    } else if (m11 > m22 && m11 > m33) {
      s = Math.sqrt(1 + m11 - m22 - m33) * 2;
      this._w = (m32 - m23) / s;
      this._x = s * 0.25;
      this._y = (m12 + m21) / s;
      this._z = (m13 + m31) / s;
    } else if (m22 > m33) {
      s = Math.sqrt(1 + m22 - m11 - m33) * 2;
      this._w = (m13 - m31) / s;
      this._x = (m12 + m21) / s;
      this._y = s * 0.25;
      this._z = (m23 + m32) / s;
    } else {
      s = Math.sqrt(1 + m33 - m11 - m22) * 2;
      this._w = (m21 - m12) / s;
      this._x = (m13 + m31) / s;
      this._y = (m23 + m32) / s;
      this._z = s * 0.25;
    }
    this.onChangeCallback();
    return this;
  }
  setFromUnitVectors(vFrom, vTo) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    let r = vFrom.dot(vTo) + 1;
    if (r < 0.000001) {
      r = 0;
      if (Math.abs(vFrom.x) > Math.abs(vFrom.z)) {
        v1.set(-vFrom.y, vFrom.x, 0);
      } else {
        v1.set(0, -vFrom.z, vFrom.y);
      }
    } else {
      v1.crossVectors(vFrom, vTo);
    }
    this._x = v1.x;
    this._y = v1.y;
    this._z = v1.z;
    this._w = r;
    return this.normalize();
  }
  inverse() {
    return this.conjugate();
  }
  conjugate() {
    this._x *= -1;
    this._y *= -1;
    this._z *= -1;
    this.onChangeCallback();
    return this;
  }
  dot(v) {
    const w = v._w === undefined ? 1 : v._w;
    return this._x * v._x + this._y * v._y + this._z * v._z + this._w * w;
  }
  lengthSq() {
    return this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w;
  }
  length() {
    return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
  }
  normalize() {
    let l = this.length();
    if (l === 0) {
      this._x = 0;
      this._y = 0;
      this._z = 0;
      this._w = 1;
    } else {
      l = 1 / l;
      this._x = this._x * l;
      this._y = this._y * l;
      this._z = this._z * l;
      this._w = this._w * l;
    }
    this.onChangeCallback();
    return this;
  }
  multiply(q) {
    return this.multiplyQuaternions(this, q);
  }
  premultiply(q) {
    return this.multiplyQuaternions(q, this);
  }
  multiplyQuaternions(a, b) {
    let qax = a._x;
    let qay = a._y;
    let qaz = a._z;
    let qaw = a._w;
    let qbx = b._x;
    let qby = b._y;
    let qbz = b._z;
    let qbw = b._w;
    this._x = qax * qbw + qaw * qbx + qay * qbz - qaz * qby;
    this._y = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
    this._z = qaz * qbw + qaw * qbz + qax * qby - qay * qbx;
    this._w = qaw * qbw - qax * qbx - qay * qby - qaz * qbz;
    this.onChangeCallback();
    return this;
  }
  slerp(qb, t, hz = true) {
    if ((t = hz ? Math.framerateNormalizeLerpAlpha(t) : Math.clamp(t)) === 0) {
      return this;
    }
    if (t === 1) {
      return this.copy(qb);
    }
    let x = this._x;
    let y = this._y;
    let z = this._z;
    let w = this._w;
    let cosHalfTheta = w * qb._w + x * qb._x + y * qb._y + z * qb._z;
    if (cosHalfTheta < 0) {
      this._w = -qb._w;
      this._x = -qb._x;
      this._y = -qb._y;
      this._z = -qb._z;
      cosHalfTheta = -cosHalfTheta;
    } else {
      this.copy(qb);
    }
    if (cosHalfTheta >= 1) {
      this._w = w;
      this._x = x;
      this._y = y;
      this._z = z;
      return this;
    }
    let sinHalfTheta = Math.sqrt(1 - cosHalfTheta * cosHalfTheta);
    if (Math.abs(sinHalfTheta) < 0.001) {
      this._w = (w + this._w) * 0.5;
      this._x = (x + this._x) * 0.5;
      this._y = (y + this._y) * 0.5;
      this._z = (z + this._z) * 0.5;
      return this;
    }
    let halfTheta = Math.atan2(sinHalfTheta, cosHalfTheta);
    let ratioA = Math.sin((1 - t) * halfTheta) / sinHalfTheta;
    let ratioB = Math.sin(t * halfTheta) / sinHalfTheta;
    this._w = w * ratioA + this._w * ratioB;
    this._x = x * ratioA + this._x * ratioB;
    this._y = y * ratioA + this._y * ratioB;
    this._z = z * ratioA + this._z * ratioB;
    this.onChangeCallback();
    return this;
  }
  equals(quaternion) {
    return quaternion._x === this._x && quaternion._y === this._y && quaternion._z === this._z && quaternion._w === this._w;
  }
  fromArray(array, offset = 0) {
    this._x = array[offset];
    this._y = array[offset + 1];
    this._z = array[offset + 2];
    this._w = array[offset + 3];
    this.onChangeCallback();
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this._x;
    array[offset + 1] = this._y;
    array[offset + 2] = this._z;
    array[offset + 3] = this._w;
    return array;
  }
  onChange(callback) {
    this.onChangeCallback = callback;
  }
  onChangeCallback() {}
}
class RayManager {
  constructor(origin, direction, near = 0, far = Infinity) {
    this.ray = new Ray(origin, direction);
    this.near = near;
    this.far = far;
    this.params = {
      Mesh: {},
      Points: {
        threshold: 1
      }
    };
  }
  set(origin, direction) {
    this.ray.set(origin, direction);
    return this;
  }
  setFromCamera(coords, camera) {
    if (camera.isPerspective) {
      this.ray.origin.setFromMatrixPosition(camera.matrixWorld);
      this.ray.direction.set(coords.x, coords.y, 0.5).unproject(camera).sub(this.ray.origin).normalize();
    } else {
      this.ray.origin.set(coords.x, coords.y, (camera.near + camera.far) / (camera.near - camera.far)).unproject(camera);
      this.ray.direction.set(0, 0, -1).transformDirection(camera.matrixWorld);
    }
  }
  _ascSort(a, b) {
    return a.distance - b.distance;
  }
  _intersectObject(object, raycaster, intersects, recursive, forceAllVisible) {
    if ((object.visible !== false || forceAllVisible) && (object.raycast && object.raycast(raycaster, intersects), recursive === true)) {
      let children = object.children;
      for (let index = 0, l = children.length; index < l; index++) {
        this._intersectObject(children[index], raycaster, intersects, true);
      }
    }
  }
  intersectObject(object, recursive, optionalTarget, forceAllVisible) {
    let intersects = optionalTarget || [];
    this._intersectObject(object, this, intersects, recursive, forceAllVisible);
    intersects.sort(this._ascSort);
    return intersects;
  }
  intersectObjects(objects, recursive, optionalTarget) {
    let intersects = optionalTarget || [];
    for (let index = 0, l = objects.length; index < l; index++) {
      this._intersectObject(objects[index], this, intersects, recursive);
    }
    intersects.sort(this._ascSort);
    return intersects;
  }
}
class Ray {
  constructor(origin = new Vector3(), direction = new Vector3()) {
    this.origin = origin;
    this.direction = direction;
  }
  set(origin, direction) {
    this.origin.copy(origin);
    this.direction.copy(direction);
    return this;
  }
  clone() {
    return new Ray().copy(this);
  }
  copy(ray) {
    this.origin.copy(ray.origin);
    this.direction.copy(ray.direction);
    return this;
  }
  at(parameterT, target = new Vector3()) {
    return target.copy(this.direction).multiplyScalar(parameterT).add(this.origin);
  }
  lookAt(v) {
    this.direction.copy(v).sub(this.origin).normalize();
    return this;
  }
  recast(target) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    this.origin.copy(this.at(target, v1));
  }
  closestPointToPoint(point, target = new Vector3()) {
    target.subVectors(point, this.origin);
    let directionDistance = target.dot(this.direction);
    if (directionDistance < 0) {
      return target.copy(this.origin);
    } else {
      return target.copy(this.direction).multiplyScalar(directionDistance).add(this.origin);
    }
  }
  distanceToPoint(point) {
    return Math.sqrt(this.distanceSqToPoint(point));
  }
  distanceSqToPoint(point) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    let directionDistance = v1.subVectors(point, this.origin).dot(this.direction);
    if (directionDistance < 0) {
      return this.origin.distanceToSquared(point);
    } else {
      v1.copy(this.direction).multiplyScalar(directionDistance).add(this.origin);
      return v1.distanceToSquared(point);
    }
  }
  distanceSqToSegment(v0, v1, optionalPointOnRay, optionalPointOnSegment) {
    let segCenter = this.V1 || new Vector3();
    let segDir = this.V2 || new Vector3();
    let diff = this.V3 || new Vector3();
    this.V1 = segCenter;
    this.V2 = segDir;
    this.V3 = diff;
    segCenter.copy(v0).add(v1).multiplyScalar(0.5);
    segDir.copy(v1).sub(v0).normalize();
    diff.copy(this.origin).sub(segCenter);
    let s0;
    let s1;
    let sqrDist;
    let extDet;
    let segExtent = v0.distanceTo(v1) * 0.5;
    let a01 = -this.direction.dot(segDir);
    let b0 = diff.dot(this.direction);
    let b1 = -diff.dot(segDir);
    let c = diff.lengthSq();
    let det = Math.abs(1 - a01 * a01);
    if (det > 0) {
      s0 = a01 * b1 - b0;
      s1 = a01 * b0 - b1;
      extDet = segExtent * det;
      if (s0 >= 0) {
        if (s1 >= -extDet) {
          if (s1 <= extDet) {
            let invDet = 1 / det;
            s0 *= invDet;
            s1 *= invDet;
            sqrDist = s0 * (s0 + a01 * s1 + b0 * 2) + s1 * (a01 * s0 + s1 + b1 * 2) + c;
          } else {
            s1 = segExtent;
            s0 = Math.max(0, -(a01 * s1 + b0));
            sqrDist = -s0 * s0 + s1 * (s1 + b1 * 2) + c;
          }
        } else {
          s1 = -segExtent;
          s0 = Math.max(0, -(a01 * s1 + b0));
          sqrDist = -s0 * s0 + s1 * (s1 + b1 * 2) + c;
        }
      } else if (s1 <= -extDet) {
        s0 = Math.max(0, -(-a01 * segExtent + b0));
        s1 = s0 > 0 ? -segExtent : Math.min(Math.max(-segExtent, -b1), segExtent);
        sqrDist = -s0 * s0 + s1 * (s1 + b1 * 2) + c;
      } else if (s1 <= extDet) {
        s0 = 0;
        s1 = Math.min(Math.max(-segExtent, -b1), segExtent);
        sqrDist = s1 * (s1 + b1 * 2) + c;
      } else {
        s0 = Math.max(0, -(a01 * segExtent + b0));
        s1 = s0 > 0 ? segExtent : Math.min(Math.max(-segExtent, -b1), segExtent);
        sqrDist = -s0 * s0 + s1 * (s1 + b1 * 2) + c;
      }
    } else {
      s1 = a01 > 0 ? -segExtent : segExtent;
      s0 = Math.max(0, -(a01 * s1 + b0));
      sqrDist = -s0 * s0 + s1 * (s1 + b1 * 2) + c;
    }
    if (optionalPointOnRay) {
      optionalPointOnRay.copy(this.direction).multiplyScalar(s0).add(this.origin);
    }
    if (optionalPointOnSegment) {
      optionalPointOnSegment.copy(segDir).multiplyScalar(s1).add(segCenter);
    }
    return sqrDist;
  }
  intersectSphere(sphere, target) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    v1.subVectors(sphere.center, this.origin);
    let tca = v1.dot(this.direction);
    let d2 = v1.dot(v1) - tca * tca;
    let radius2 = sphere.radius * sphere.radius;
    if (d2 > radius2) {
      return null;
    }
    let thc = Math.sqrt(radius2 - d2);
    let t0 = tca - thc;
    let t1 = tca + thc;
    if (t0 < 0 && t1 < 0) {
      return null;
    } else if (t0 < 0) {
      return this.at(t1, target);
    } else {
      return this.at(t0, target);
    }
  }
  intersectsSphere(sphere) {
    return this.distanceSqToPoint(sphere.center) <= sphere.radius * sphere.radius;
  }
  distanceToPlane(plane) {
    let denominator = plane.normal.dot(this.direction);
    if (denominator === 0) {
      if (plane.distanceToPoint(this.origin) === 0) {
        return 0;
      } else {
        return null;
      }
    }
    let t = -(this.origin.dot(plane.normal) + plane.constant) / denominator;
    if (t >= 0) {
      return t;
    } else {
      return null;
    }
  }
  intersectPlane(plane, target) {
    let t = this.distanceToPlane(plane);
    if (t === null) {
      return null;
    } else {
      return this.at(t, target);
    }
  }
  intersectsPlane(plane) {
    let distToPoint = plane.distanceToPoint(this.origin);
    return distToPoint === 0 || plane.normal.dot(this.direction) * distToPoint < 0;
  }
  intersectBox(box, target) {
    let tmin;
    let tmax;
    let tymin;
    let tymax;
    let tzmin;
    let tzmax;
    let invdirx = 1 / this.direction.x;
    let invdiry = 1 / this.direction.y;
    let invdirz = 1 / this.direction.z;
    let origin = this.origin;
    if (invdirx >= 0) {
      tmin = (box.min.x - origin.x) * invdirx;
      tmax = (box.max.x - origin.x) * invdirx;
    } else {
      tmin = (box.max.x - origin.x) * invdirx;
      tmax = (box.min.x - origin.x) * invdirx;
    }
    if (invdiry >= 0) {
      tymin = (box.min.y - origin.y) * invdiry;
      tymax = (box.max.y - origin.y) * invdiry;
    } else {
      tymin = (box.max.y - origin.y) * invdiry;
      tymax = (box.min.y - origin.y) * invdiry;
    }
    if (tmin > tymax || tymin > tmax) {
      return null;
    } else {
      if (tymin > tmin || tmin != tmin) {
        tmin = tymin;
      }
      if (tymax < tmax || tmax != tmax) {
        tmax = tymax;
      }
      if (invdirz >= 0) {
        tzmin = (box.min.z - origin.z) * invdirz;
        tzmax = (box.max.z - origin.z) * invdirz;
      } else {
        tzmin = (box.max.z - origin.z) * invdirz;
        tzmax = (box.min.z - origin.z) * invdirz;
      }
      if (tmin > tzmax || tzmin > tmax) {
        return null;
      } else {
        if (tzmin > tmin || tmin != tmin) {
          tmin = tzmin;
        }
        if (tzmax < tmax || tmax != tmax) {
          tmax = tzmax;
        }
        if (tmax < 0) {
          return null;
        } else {
          return this.at(tmin >= 0 ? tmin : tmax, target);
        }
      }
    }
  }
  intersectsBox(box) {
    let v = this.V1 || new Vector3();
    this.V1 = v;
    return this.intersectBox(box, v) !== null;
  }
  intersectsTriangle(a, b, c, backfaceCulling, target) {
    let diff = this.V1 || new Vector3();
    let edge1 = this.V2 || new Vector3();
    let edge2 = this.V3 || new Vector3();
    let normal = this.V4 || new Vector3();
    this.V1 = diff;
    this.V2 = edge1;
    this.V3 = edge2;
    this.V4 = normal;
    edge1.subVectors(b, a);
    edge2.subVectors(c, a);
    normal.crossVectors(edge1, edge2);
    let sign;
    let DdN = this.direction.dot(normal);
    if (DdN > 0) {
      if (backfaceCulling) {
        return null;
      }
      sign = 1;
    } else {
      if (!(DdN < 0)) {
        return null;
      }
      sign = -1;
      DdN = -DdN;
    }
    diff.subVectors(this.origin, a);
    let DdQxE2 = sign * this.direction.dot(edge2.crossVectors(diff, edge2));
    if (DdQxE2 < 0) {
      return null;
    }
    let DdE1xQ = sign * this.direction.dot(edge1.cross(diff));
    if (DdE1xQ < 0) {
      return null;
    }
    if (DdQxE2 + DdE1xQ > DdN) {
      return null;
    }
    let QdN = -sign * diff.dot(normal);
    if (QdN < 0) {
      return null;
    } else {
      return this.at(QdN / DdN, target);
    }
  }
  applyMatrix4(matrix4) {
    this.origin.applyMatrix4(matrix4);
    this.direction.transformDirection(matrix4);
    return this;
  }
  equals(ray) {
    return ray.origin.equals(this.origin) && ray.direction.equals(this.direction);
  }
}
class Sphere {
  constructor(center = new Vector3(), radius = 0) {
    this.center = center;
    this.radius = radius;
  }
  set(center, radius) {
    this.center.copy(center);
    this.radius = radius;
    return this;
  }
  setFromPoints(points, optionalCenter) {
    let box = this.V1 || new Box3();
    this.V1 = box;
    let center = this.center;
    if (optionalCenter !== undefined) {
      center.copy(optionalCenter);
    } else {
      box.setFromPoints(points).getCenter(center);
    }
    let maxRadiusSq = 0;
    for (let index = 0, il = points.length; index < il; index++) {
      maxRadiusSq = Math.max(maxRadiusSq, center.distanceToSquared(points[index]));
    }
    this.radius = Math.sqrt(maxRadiusSq);
    return this;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(sphere) {
    this.center.copy(sphere.center);
    this.radius = sphere.radius;
    return this;
  }
  empty() {
    return this.radius <= 0;
  }
  containsPoint(point) {
    return point.distanceToSquared(this.center) <= this.radius * this.radius;
  }
  distanceToPoint(point) {
    return point.distanceTo(this.center) - this.radius;
  }
  intersectsSphere(sphere) {
    let radiusSum = this.radius + sphere.radius;
    return sphere.center.distanceToSquared(this.center) <= radiusSum * radiusSum;
  }
  intersectsBox(box) {
    return box.intersectsSphere(this);
  }
  intersectsPlane(plane) {
    return Math.abs(plane.distanceToPoint(this.center)) <= this.radius;
  }
  clampPoint(point, target = new Vector3()) {
    let deltaLengthSq = this.center.distanceToSquared(point);
    target.copy(point);
    if (deltaLengthSq > this.radius * this.radius) {
      target.sub(this.center).normalize();
      target.multiplyScalar(this.radius).add(this.center);
    }
    return target;
  }
  getBoundingBox(target = new Box3()) {
    target.set(this.center, this.center);
    target.expandByScalar(this.radius);
    return target;
  }
  applyMatrix4(matrix) {
    this.center.applyMatrix4(matrix);
    this.radius = this.radius * matrix.getMaxScaleOnAxis();
    return this;
  }
  translate(offset) {
    this.center.add(offset);
    return this;
  }
  equals(sphere) {
    return sphere.center.equals(this.center) && sphere.radius === this.radius;
  }
}
class Spherical {
  constructor(radius = 1, phi = 0, theta = 0) {
    this.radius = radius;
    this.phi = phi;
    this.theta = theta;
  }
  set(radius, phi, theta) {
    this.radius = radius;
    this.phi = phi;
    this.theta = theta;
    return this;
  }
  clone() {
    return new Spherical().copy(this);
  }
  copy(other) {
    this.radius = other.radius;
    this.phi = other.phi;
    this.theta = other.theta;
    return this;
  }
  makeSafe() {
    this.phi = Math.max(0.000001, Math.min(Math.PI - 0.000001, this.phi));
    return this;
  }
  setFromVector3(vec3) {
    this.radius = vec3.length();
    if (this.radius === 0) {
      this.theta = 0;
      this.phi = 0;
    } else {
      this.theta = Math.atan2(vec3.x, vec3.z);
      this.phi = Math.acos(Math.clamp(vec3.y / this.radius, -1, 1));
    }
    return this;
  }
}
class Triangle {
  constructor(a = new Vector3(), b = new Vector3(), c = new Vector3()) {
    this.a = a;
    this.b = b;
    this.c = c;
  }
  set(a, b, c) {
    this.a.copy(a);
    this.b.copy(b);
    this.c.copy(c);
    return this;
  }
  setFromPointsAndIndices(points, i0, i1, i2) {
    this.a.copy(points[i0]);
    this.b.copy(points[i1]);
    this.c.copy(points[i2]);
    return this;
  }
  clone() {
    return new Triangle().copy(this);
  }
  copy(triangle) {
    this.a.copy(triangle.a);
    this.b.copy(triangle.b);
    this.c.copy(triangle.c);
    return this;
  }
  getArea() {
    let v0 = this.V0 || new Vector3();
    let v1 = this.V1 || new Vector3();
    this.V0 = v0;
    this.V1 = v1;
    v0.subVectors(this.c, this.b);
    v1.subVectors(this.a, this.b);
    return v0.cross(v1).length() * 0.5;
  }
  getMidpoint(target = new Vector3()) {
    return target.addVectors(this.a, this.b).add(this.c).multiplyScalar(1 / 3);
  }
  getNormal(target) {
    return Triangle.getNormal(this.a, this.b, this.c, target);
  }
  getPlane(target = new Vector3()) {
    return target.setFromCoplanarPoints(this.a, this.b, this.c);
  }
  getBarycoord(point, target) {
    return Triangle.getBarycoord(point, this.a, this.b, this.c, target);
  }
  containsPoint(point) {
    return Triangle.containsPoint(point, this.a, this.b, this.c);
  }
  intersectsBox(box) {
    return box.intersectsTriangle(this);
  }
  equals(triangle) {
    return triangle.a.equals(this.a) && triangle.b.equals(this.b) && triangle.c.equals(this.c);
  }
}
class Vector2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }
  set(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }
  get width() {
    return this.x;
  }
  get height() {
    return this.y;
  }
  setScalar(s) {
    this.x = this.y = s;
    return this;
  }
  clone() {
    return new Vector2(this.x, this.y);
  }
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    return this;
  }
  add(v) {
    this.x += v.x;
    this.y += v.y;
    return this;
  }
  addScalar(s) {
    this.x += s;
    this.y += s;
    return this;
  }
  addVectors(a, b) {
    this.x = a.x + b.x;
    this.y = a.y + b.y;
    return this;
  }
  addScaledVector(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    return this;
  }
  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    return this;
  }
  subScalar(s) {
    this.x -= s;
    this.y -= s;
    return this;
  }
  subVectors(a, b) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    return this;
  }
  multiply(v) {
    this.x *= v.x;
    this.y *= v.y;
    return this;
  }
  multiplyScalar(scalar) {
    this.x *= scalar;
    this.y *= scalar;
    return this;
  }
  divide(v) {
    this.x /= v.x;
    this.y /= v.y;
    return this;
  }
  divideScalar(scalar) {
    return this.multiplyScalar(1 / scalar);
  }
  applyMatrix3(m) {
    let x = this.x;
    let y = this.y;
    let e = m.elements;
    this.x = e[0] * x + e[3] * y + e[6];
    this.y = e[1] * x + e[4] * y + e[7];
    return this;
  }
  min(v) {
    this.x = Math.min(this.x, v.x);
    this.y = Math.min(this.y, v.y);
    return this;
  }
  max(v) {
    this.x = Math.max(this.x, v.x);
    this.y = Math.max(this.y, v.y);
    return this;
  }
  clamp(min, max) {
    this.x = Math.max(min.x, Math.min(max.x, this.x));
    this.y = Math.max(min.y, Math.min(max.y, this.y));
    return this;
  }
  clampScalar(minVal, maxVal) {
    let min = new Vector2();
    let max = new Vector2();
    min.set(minVal, minVal);
    max.set(maxVal, maxVal);
    return this.clamp(min, max);
  }
  clampLength(min, max) {
    let length = this.length();
    return this.divideScalar(length || 1).multiplyScalar(Math.max(min, Math.min(max, length)));
  }
  floor() {
    this.x = Math.floor(this.x);
    this.y = Math.floor(this.y);
    return this;
  }
  ceil() {
    this.x = Math.ceil(this.x);
    this.y = Math.ceil(this.y);
    return this;
  }
  round() {
    this.x = Math.round(this.x);
    this.y = Math.round(this.y);
    return this;
  }
  roundToZero() {
    this.x = this.x < 0 ? Math.ceil(this.x) : Math.floor(this.x);
    this.y = this.y < 0 ? Math.ceil(this.y) : Math.floor(this.y);
    return this;
  }
  negate() {
    this.x = -this.x;
    this.y = -this.y;
    return this;
  }
  dot(v) {
    return this.x * v.x + this.y * v.y;
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  angle() {
    let angle = Math.atan2(this.y, this.x);
    if (angle < 0) {
      angle += Math.PI * 2;
    }
    return angle;
  }
  angleTo(a, b) {
    b ||= this;
    return Math.atan2(a.y - b.y, a.x - b.x);
  }
  distanceTo(v) {
    return Math.sqrt(this.distanceToSquared(v));
  }
  distanceToSquared(v) {
    let dx = this.x - v.x;
    let dy = this.y - v.y;
    return dx * dx + dy * dy;
  }
  manhattanDistanceTo(v) {
    return Math.abs(this.x - v.x) + Math.abs(this.y - v.y);
  }
  setLength(length) {
    return this.normalize().multiplyScalar(length);
  }
  lerp(v, alpha, hz) {
    this.x = Math.lerp(v.x, this.x, alpha, hz);
    this.y = Math.lerp(v.y, this.y, alpha, hz);
    return this;
  }
  lerpVectors(v1, v2, alpha) {
    return this.subVectors(v2, v1).multiplyScalar(alpha).add(v1);
  }
  equals(v) {
    return v.x === this.x && v.y === this.y;
  }
  setAngleRadius(a, r) {
    this.x = Math.cos(a) * r;
    this.y = Math.sin(a) * r;
    return this;
  }
  addAngleRadius(a, r) {
    this.x += Math.cos(a) * r;
    this.y += Math.sin(a) * r;
    return this;
  }
  fromArray(array, offset = 0) {
    this.x = Number(array[offset]);
    this.y = Number(array[offset + 1]);
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this.x;
    array[offset + 1] = this.y;
    return array;
  }
  rotateAround(center, angle) {
    let c = Math.cos(angle);
    let s = Math.sin(angle);
    let x = this.x - center.x;
    let y = this.y - center.y;
    this.x = x * c - y * s + center.x;
    this.y = x * s + y * c + center.y;
    return this;
  }
  fromBufferAttribute(attribute, index) {
    this.x = attribute.array[index * 2 + 0];
    this.y = attribute.array[index * 2 + 1];
  }
}
class Vector3 {
  constructor(x, y, z) {
    this.x = x || 0;
    this.y = y || 0;
    this.z = z || 0;
  }
  set(x, y, z) {
    this.x = x || 0;
    this.y = y || 0;
    this.z = z || 0;
    return this;
  }
  setScalar(scalar) {
    this.x = scalar;
    this.y = scalar;
    this.z = scalar;
    return this;
  }
  clone() {
    return new Vector3(this.x, this.y, this.z);
  }
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }
  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }
  addScalar(s) {
    this.x += s;
    this.y += s;
    this.z += s;
    return this;
  }
  addVectors(a, b) {
    this.x = a.x + b.x;
    this.y = a.y + b.y;
    this.z = a.z + b.z;
    return this;
  }
  addScaledVector(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    return this;
  }
  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }
  subScalar(s) {
    this.x -= s;
    this.y -= s;
    this.z -= s;
    return this;
  }
  subVectors(a, b) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    this.z = a.z - b.z;
    return this;
  }
  multiply(v) {
    this.x *= v.x;
    this.y *= v.y;
    this.z *= v.z;
    return this;
  }
  multiplyScalar(scalar) {
    this.x *= scalar;
    this.y *= scalar;
    this.z *= scalar;
    return this;
  }
  multiplyVectors(a, b) {
    this.x = a.x * b.x;
    this.y = a.y * b.y;
    this.z = a.z * b.z;
    return this;
  }
  applyEuler(euler) {
    let quaternion = this.Q1 || new Quaternion();
    this.Q1 = quaternion;
    return this.applyQuaternion(quaternion.setFromEuler(euler));
  }
  applyAxisAngle(axis, angle) {
    let quaternion = this.Q1 || new Quaternion();
    this.Q1 = quaternion;
    return this.applyQuaternion(quaternion.setFromAxisAngle(axis, angle));
  }
  applyMatrix3(m) {
    let x = this.x;
    let y = this.y;
    let z = this.z;
    let e = m.elements;
    this.x = e[0] * x + e[3] * y + e[6] * z;
    this.y = e[1] * x + e[4] * y + e[7] * z;
    this.z = e[2] * x + e[5] * y + e[8] * z;
    return this;
  }
  applyMatrix4(m) {
    let x = this.x;
    let y = this.y;
    let z = this.z;
    let e = m.elements;
    let w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    this.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    this.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    this.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    return this;
  }
  applyQuaternion(q) {
    let x = this.x;
    let y = this.y;
    let z = this.z;
    let qx = q.x;
    let qy = q.y;
    let qz = q.z;
    let qw = q.w;
    if (qx == 0 && qy == 0 && qz == 0 && qw == 1) {
      return this;
    }
    let ix = qw * x + qy * z - qz * y;
    let iy = qw * y + qz * x - qx * z;
    let iz = qw * z + qx * y - qy * x;
    let iw = -qx * x - qy * y - qz * z;
    this.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    this.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    this.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    return this;
  }
  project(camera) {
    let matrix = this.M1 || new Matrix4();
    this.M1 = matrix;
    matrix.multiplyMatrices(camera.projectionMatrix, matrix.getInverse(camera.matrixWorld));
    return this.applyMatrix4(matrix);
  }
  unproject(camera) {
    let matrix = this.M1 || new Matrix4();
    this.M1 = matrix;
    matrix.multiplyMatrices(camera.matrixWorld, matrix.getInverse(camera.projectionMatrix));
    return this.applyMatrix4(matrix);
  }
  transformDirection(m) {
    let x = this.x;
    let y = this.y;
    let z = this.z;
    let e = m.elements;
    this.x = e[0] * x + e[4] * y + e[8] * z;
    this.y = e[1] * x + e[5] * y + e[9] * z;
    this.z = e[2] * x + e[6] * y + e[10] * z;
    return this.normalize();
  }
  divide(v) {
    this.x /= v.x;
    this.y /= v.y;
    this.z /= v.z;
    return this;
  }
  divideScalar(scalar) {
    return this.multiplyScalar(1 / scalar);
  }
  min(v) {
    this.x = Math.min(this.x, v.x);
    this.y = Math.min(this.y, v.y);
    this.z = Math.min(this.z, v.z);
    return this;
  }
  max(v) {
    this.x = Math.max(this.x, v.x);
    this.y = Math.max(this.y, v.y);
    this.z = Math.max(this.z, v.z);
    return this;
  }
  clamp(min, max) {
    this.x = Math.max(min.x, Math.min(max.x, this.x));
    this.y = Math.max(min.y, Math.min(max.y, this.y));
    this.z = Math.max(min.z, Math.min(max.z, this.z));
    return this;
  }
  clampScalar(minVal, maxVal) {
    let min = new Vector3();
    let max = new Vector3();
    min.set(minVal, minVal, minVal);
    max.set(maxVal, maxVal, maxVal);
    return this.clamp(min, max);
  }
  clampLength(min, max) {
    let length = this.length();
    return this.divideScalar(length || 1).multiplyScalar(Math.max(min, Math.min(max, length)));
  }
  floor() {
    this.x = Math.floor(this.x);
    this.y = Math.floor(this.y);
    this.z = Math.floor(this.z);
    return this;
  }
  ceil() {
    this.x = Math.ceil(this.x);
    this.y = Math.ceil(this.y);
    this.z = Math.ceil(this.z);
    return this;
  }
  round() {
    this.x = Math.round(this.x);
    this.y = Math.round(this.y);
    this.z = Math.round(this.z);
    return this;
  }
  roundToZero() {
    this.x = this.x < 0 ? Math.ceil(this.x) : Math.floor(this.x);
    this.y = this.y < 0 ? Math.ceil(this.y) : Math.floor(this.y);
    this.z = this.z < 0 ? Math.ceil(this.z) : Math.floor(this.z);
    return this;
  }
  negate() {
    this.x = -this.x;
    this.y = -this.y;
    this.z = -this.z;
    return this;
  }
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  setLength(length) {
    return this.normalize().multiplyScalar(length);
  }
  lerp(v, alpha, hz) {
    this.x = Math.lerp(v.x, this.x, alpha, hz);
    this.y = Math.lerp(v.y, this.y, alpha, hz);
    this.z = Math.lerp(v.z, this.z, alpha, hz);
    return this;
  }
  lerpVectors(v1, v2, alpha) {
    return this.subVectors(v2, v1).multiplyScalar(alpha).add(v1);
  }
  cross(v) {
    return this.crossVectors(this, v);
  }
  crossVectors(a, b) {
    let ax = a.x;
    let ay = a.y;
    let az = a.z;
    let bx = b.x;
    let by = b.y;
    let bz = b.z;
    this.x = ay * bz - az * by;
    this.y = az * bx - ax * bz;
    this.z = ax * by - ay * bx;
    return this;
  }
  projectOnVector(vector) {
    let scalar = vector.dot(this) / vector.lengthSq();
    return this.copy(vector).multiplyScalar(scalar);
  }
  projectOnPlane(planeNormal) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    v1.copy(this).projectOnVector(planeNormal);
    return this.sub(v1);
  }
  reflect(normal) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    return this.sub(v1.copy(normal).multiplyScalar(this.dot(normal) * 2));
  }
  angleTo(v) {
    let theta = this.dot(v) / Math.sqrt(this.lengthSq() * v.lengthSq());
    return Math.acos(Math.clamp(theta, -1, 1));
  }
  distanceTo(v) {
    return Math.sqrt(this.distanceToSquared(v));
  }
  distanceToSquared(v) {
    let dx = this.x - v.x;
    let dy = this.y - v.y;
    let dz = this.z - v.z;
    return dx * dx + dy * dy + dz * dz;
  }
  manhattanDistanceTo(v) {
    return Math.abs(this.x - v.x) + Math.abs(this.y - v.y) + Math.abs(this.z - v.z);
  }
  setFromCylindrical(c) {
    this.x = c.radius * Math.sin(c.theta);
    this.y = c.y;
    this.z = c.radius * Math.cos(c.theta);
    return this;
  }
  setFromMatrixPosition(m) {
    let e = m.elements;
    this.x = e[12];
    this.y = e[13];
    this.z = e[14];
    return this;
  }
  setFromMatrixScale(m) {
    let sx = this.setFromMatrixColumn(m, 0).length();
    let sy = this.setFromMatrixColumn(m, 1).length();
    let sz = this.setFromMatrixColumn(m, 2).length();
    this.x = sx;
    this.y = sy;
    this.z = sz;
    return this;
  }
  setFromMatrixColumn(m, index) {
    return this.fromArray(m.elements, index * 4);
  }
  setAngleRadius(a, r, dir = "xy") {
    this[dir[0]] = Math.cos(a) * r;
    this[dir[1]] = Math.sin(a) * r;
    return this;
  }
  addAngleRadius(a, r, dir = "xy") {
    this[dir[0]] += Math.cos(a) * r;
    this[dir[1]] += Math.sin(a) * r;
    return this;
  }
  equals(v) {
    return v.x === this.x && v.y === this.y && v.z === this.z;
  }
  fromArray(array, offset = 0) {
    this.x = Number(array[offset]);
    this.y = Number(array[offset + 1]);
    this.z = Number(array[offset + 2]);
    return this;
  }
  setFromSpherical(s) {
    this.setFromSphericalCoords(s.radius, s.phi, s.theta);
  }
  setFromSphericalCoords(radius, phi, theta) {
    let sinPhiRadius = Math.sin(phi) * radius;
    this.x = sinPhiRadius * Math.sin(theta);
    this.y = Math.cos(phi) * radius;
    this.z = sinPhiRadius * Math.cos(theta);
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this.x;
    array[offset + 1] = this.y;
    array[offset + 2] = this.z;
    return array;
  }
  fromBufferAttribute(attribute, index) {
    this.x = attribute.array[index * 3 + 0];
    this.y = attribute.array[index * 3 + 1];
    this.z = attribute.array[index * 3 + 2];
    return this;
  }
}
class Vector3D {
  constructor(x, y, z) {
    this._x = x || 0;
    this._y = y || 0;
    this._z = z || 0;
  }
  get x() {
    return this._x;
  }
  set x(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Vector3D::NaN");
    }
    let dirty = Math.abs(this._x - v) > Base3D.DIRTY_EPSILON;
    this._x = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  get y() {
    return this._y;
  }
  set y(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Vector3D::NaN");
    }
    let dirty = Math.abs(this._y - v) > Base3D.DIRTY_EPSILON;
    this._y = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  get z() {
    return this._z;
  }
  set z(v) {
    if (zUtils3D.LOCAL && isNaN(v)) {
      return console.trace("Vector3D::NaN");
    }
    let dirty = Math.abs(this._z - v) > Base3D.DIRTY_EPSILON;
    this._z = v;
    if (dirty) {
      this.onChangeCallback();
    }
  }
  onChangeCallback() {}
  set(x = 0, y = 0, z = 0) {
    const abs = Math.abs;
    let dirty = abs(this._x - x) > Base3D.DIRTY_EPSILON || abs(this._y - y) > Base3D.DIRTY_EPSILON || abs(this._z - z) > Base3D.DIRTY_EPSILON;
    this._x = x;
    this._y = y;
    this._z = z;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  setScalar(scalar) {
    const abs = Math.abs;
    let dirty = abs(this._x - scalar) > Base3D.DIRTY_EPSILON || abs(this._y - scalar) > Base3D.DIRTY_EPSILON || abs(this._z - scalar) > Base3D.DIRTY_EPSILON;
    this._x = scalar;
    this._y = scalar;
    this._z = scalar;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  clone() {
    return new Vector3(this._x, this._y, this._z);
  }
  copy(v) {
    const abs = Math.abs;
    let dirty = abs(this._x - v.x) > Base3D.DIRTY_EPSILON || abs(this._y - v.y) > Base3D.DIRTY_EPSILON || abs(this._z - v.z) > Base3D.DIRTY_EPSILON;
    this._x = v.x;
    this._y = v.y;
    this._z = v.z;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  add(v) {
    let nx = this._x + v.x;
    let ny = this._y + v.y;
    let nz = this._z + v.z;
    const abs = Math.abs;
    let dirty = abs(this._x - nx) > Base3D.DIRTY_EPSILON || abs(this._y - ny) > Base3D.DIRTY_EPSILON || abs(this._z - nz) > Base3D.DIRTY_EPSILON;
    this._x = nx;
    this._y = ny;
    this._z = nz;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  addScalar(s) {
    let nx = this._x + s;
    let ny = this._y + s;
    let nz = this._z + s;
    const abs = Math.abs;
    let dirty = abs(this._x - nx) > Base3D.DIRTY_EPSILON || abs(this._y - ny) > Base3D.DIRTY_EPSILON || abs(this._z - nz) > Base3D.DIRTY_EPSILON;
    this._x = nx;
    this._y = ny;
    this._z = nz;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  addVectors(a, b) {
    this._x = a.x + b.x;
    this._y = a.y + b.y;
    this._z = a.z + b.z;
    this.onChangeCallback();
    return this;
  }
  addScaledVector(v) {
    this._x += v.x * s;
    this._y += v.y * s;
    this._z += v.z * s;
    this.onChangeCallback();
    return this;
  }
  sub(v) {
    let nx = this._x - v.x;
    let ny = this._y - v.y;
    let nz = this._z - v.z;
    const abs = Math.abs;
    let dirty = abs(this._x - nx) > Base3D.DIRTY_EPSILON || abs(this._y - ny) > Base3D.DIRTY_EPSILON || abs(this._z - nz) > Base3D.DIRTY_EPSILON;
    this._x = nx;
    this._y = ny;
    this._z = nz;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  subScalar(s) {
    let nx = this._x - s;
    let ny = this._y - s;
    let nz = this._z - s;
    const abs = Math.abs;
    let dirty = abs(this._x - nx) > Base3D.DIRTY_EPSILON || abs(this._y - ny) > Base3D.DIRTY_EPSILON || abs(this._z - nz) > Base3D.DIRTY_EPSILON;
    this._x = nx;
    this._y = ny;
    this._z = nz;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  subVectors(a, b) {
    this._x = a.x - b.x;
    this._y = a.y - b.y;
    this._z = a.z - b.z;
    this.onChangeCallback();
    return this;
  }
  multiply(v) {
    let nx = this._x * v.x;
    let ny = this._y * v.y;
    let nz = this._z * v.z;
    const abs = Math.abs;
    let dirty = abs(this._x - nx) > Base3D.DIRTY_EPSILON || abs(this._y - ny) > Base3D.DIRTY_EPSILON || abs(this._z - nz) > Base3D.DIRTY_EPSILON;
    this._x = nx;
    this._y = ny;
    this._z = nz;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  multiplyScalar(scalar) {
    let nx = this._x * scalar;
    let ny = this._y * scalar;
    let nz = this._z * scalar;
    const abs = Math.abs;
    let dirty = abs(this._x - nx) > Base3D.DIRTY_EPSILON || abs(this._y - ny) > Base3D.DIRTY_EPSILON || abs(this._z - nz) > Base3D.DIRTY_EPSILON;
    this._x = nx;
    this._y = ny;
    this._z = nz;
    if (dirty) {
      this.onChangeCallback();
    }
    return this;
  }
  multiplyVectors(a, b) {
    this._x = a.x * b.x;
    this._y = a.y * b.y;
    this._z = a.z * b.z;
    this.onChangeCallback();
    return this;
  }
  applyEuler(euler) {
    let quaternion = this.Q1 || new Quaternion();
    this.Q1 = quaternion;
    return this.applyQuaternion(quaternion.setFromEuler(euler));
  }
  applyAxisAngle(axis, angle) {
    let quaternion = this.Q1 || new Quaternion();
    this.Q1 = quaternion;
    return this.applyQuaternion(quaternion.setFromAxisAngle(axis, angle));
  }
  applyMatrix3(m) {
    let x = this._x;
    let y = this._y;
    let z = this._z;
    let e = m.elements;
    this._x = e[0] * x + e[3] * y + e[6] * z;
    this._y = e[1] * x + e[4] * y + e[7] * z;
    this._z = e[2] * x + e[5] * y + e[8] * z;
    this.onChangeCallback();
    return this;
  }
  applyMatrix4(m) {
    let x = this._x;
    let y = this._y;
    let z = this._z;
    let e = m.elements;
    let w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    this._x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    this._y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    this._z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    this.onChangeCallback();
    return this;
  }
  applyQuaternion(q) {
    let x = this._x;
    let y = this._y;
    let z = this._z;
    let qx = q.x;
    let qy = q.y;
    let qz = q.z;
    let qw = q.w;
    let ix = qw * x + qy * z - qz * y;
    let iy = qw * y + qz * x - qx * z;
    let iz = qw * z + qx * y - qy * x;
    let iw = -qx * x - qy * y - qz * z;
    this._x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    this._y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    this._z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    this.onChangeCallback();
    return this;
  }
  project(camera) {
    let matrix = this.M1 || new Matrix4();
    this.M1 = matrix;
    matrix.multiplyMatrices(camera.projectionMatrix, matrix.getInverse(camera.matrixWorld));
    return this.applyMatrix4(matrix);
  }
  unproject(camera) {
    let matrix = this.M1 || new Matrix4();
    this.M1 = matrix;
    matrix.multiplyMatrices(camera.matrixWorld, matrix.getInverse(camera.projectionMatrix));
    return this.applyMatrix4(matrix);
  }
  transformDirection(m) {
    let x = this._x;
    let y = this._y;
    let z = this._z;
    let e = m.elements;
    this._x = e[0] * x + e[4] * y + e[8] * z;
    this._y = e[1] * x + e[5] * y + e[9] * z;
    this._z = e[2] * x + e[6] * y + e[10] * z;
    this.onChangeCallback();
    return this.normalize();
  }
  divide(v) {
    this._x /= v.x;
    this._y /= v.y;
    this._z /= v.z;
    this.onChangeCallback();
    return this;
  }
  divideScalar(scalar) {
    return this.multiplyScalar(1 / scalar);
  }
  min(v) {
    this._x = Math.min(this._x, v.x);
    this._y = Math.min(this._y, v.y);
    this._z = Math.min(this._z, v.z);
    this.onChangeCallback();
    return this;
  }
  max(v) {
    this._x = Math.max(this._x, v.x);
    this._y = Math.max(this._y, v.y);
    this._z = Math.max(this._z, v.z);
    return this;
  }
  clamp(min, max) {
    this._x = Math.max(min.x, Math.min(max.x, this._x));
    this._y = Math.max(min.y, Math.min(max.y, this._y));
    this._z = Math.max(min.z, Math.min(max.z, this._z));
    return this;
  }
  clampScalar(minVal, maxVal) {
    let min = new Vector3();
    let max = new Vector3();
    min.set(minVal, minVal, minVal);
    max.set(maxVal, maxVal, maxVal);
    return this.clamp(min, max);
  }
  clampLength(min, max) {
    let length = this.length();
    return this.divideScalar(length || 1).multiplyScalar(Math.max(min, Math.min(max, length)));
  }
  floor() {
    this._x = Math.floor(this._x);
    this._y = Math.floor(this._y);
    this._z = Math.floor(this._z);
    this.onChangeCallback();
    return this;
  }
  ceil() {
    this._x = Math.ceil(this._x);
    this._y = Math.ceil(this._y);
    this._z = Math.ceil(this._z);
    this.onChangeCallback();
    return this;
  }
  round() {
    this._x = Math.round(this._x);
    this._y = Math.round(this._y);
    this._z = Math.round(this._z);
    this.onChangeCallback();
    return this;
  }
  roundToZero() {
    this._x = this._x < 0 ? Math.ceil(this._x) : Math.floor(this._x);
    this._y = this._y < 0 ? Math.ceil(this._y) : Math.floor(this._y);
    this._z = this._z < 0 ? Math.ceil(this._z) : Math.floor(this._z);
    this.onChangeCallback();
    return this;
  }
  negate() {
    this._x = -this._x;
    this._y = -this._y;
    this._z = -this._z;
    this.onChangeCallback();
    return this;
  }
  dot(v) {
    return this._x * v.x + this._y * v.y + this._z * v.z;
  }
  lengthSq() {
    return this._x * this._x + this._y * this._y + this._z * this._z;
  }
  length() {
    return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z);
  }
  manhattanLength() {
    return Math.abs(this._x) + Math.abs(this._y) + Math.abs(this._z);
  }
  normalize() {
    this.onChangeCallback();
    return this.divideScalar(this.length() || 1);
  }
  setLength(length) {
    this.onChangeCallback();
    return this.normalize().multiplyScalar(length);
  }
  lerp(v, alpha, hz) {
    this._x = Math.lerp(v.x, this._x, alpha, hz);
    this._y = Math.lerp(v.y, this._y, alpha, hz);
    this._z = Math.lerp(v.z, this._z, alpha, hz);
    this.onChangeCallback();
    return this;
  }
  lerpVectors(v1, v2, alpha) {
    this.onChangeCallback();
    return this.subVectors(v2, v1).multiplyScalar(alpha).add(v1);
  }
  cross(v) {
    return this.crossVectors(this, v);
  }
  crossVectors(a, b) {
    let ax = a.x;
    let ay = a.y;
    let az = a.z;
    let bx = b.x;
    let by = b.y;
    let bz = b.z;
    this._x = ay * bz - az * by;
    this._y = az * bx - ax * bz;
    this._z = ax * by - ay * bx;
    this.onChangeCallback();
    return this;
  }
  projectOnVector(vector) {
    let scalar = vector.dot(this) / vector.lengthSq();
    return this.copy(vector).multiplyScalar(scalar);
  }
  projectOnPlane(planeNormal) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    this.onChangeCallback();
    v1.copy(this).projectOnVector(planeNormal);
    return this.sub(v1);
  }
  reflect(normal) {
    let v1 = this.V1 || new Vector3();
    this.V1 = v1;
    this.onChangeCallback();
    return this.sub(v1.copy(normal).multiplyScalar(this.dot(normal) * 2));
  }
  angleTo(v) {
    let theta = this.dot(v) / Math.sqrt(this.lengthSq() * v.lengthSq());
    return Math.acos(Math.clamp(theta, -1, 1));
  }
  distanceTo(v) {
    return Math.sqrt(this.distanceToSquared(v));
  }
  distanceToSquared(v) {
    let dx = this._x - v.x;
    let dy = this._y - v.y;
    let dz = this._z - v.z;
    return dx * dx + dy * dy + dz * dz;
  }
  manhattanDistanceTo(v) {
    return Math.abs(this._x - v.x) + Math.abs(this._y - v.y) + Math.abs(this._z - v.z);
  }
  setFromSpherical(s) {
    let sinPhiRadius = Math.sin(s.phi) * s.radius;
    this._x = sinPhiRadius * Math.sin(s.theta);
    this._y = Math.cos(s.phi) * s.radius;
    this._z = sinPhiRadius * Math.cos(s.theta);
    this.onChangeCallback();
    return this;
  }
  setFromCylindrical(c) {
    this._x = c.radius * Math.sin(c.theta);
    this._y = c.y;
    this._z = c.radius * Math.cos(c.theta);
    this.onChangeCallback();
    return this;
  }
  setFromMatrixPosition(m) {
    let e = m.elements;
    this._x = e[12];
    this._y = e[13];
    this._z = e[14];
    this.onChangeCallback();
    return this;
  }
  setFromMatrixScale(m) {
    let sx = this.setFromMatrixColumn(m, 0).length();
    let sy = this.setFromMatrixColumn(m, 1).length();
    let sz = this.setFromMatrixColumn(m, 2).length();
    this.onChangeCallback();
    this._x = sx;
    this._y = sy;
    this._z = sz;
    return this;
  }
  setFromMatrixColumn(m, index) {
    this.onChangeCallback();
    return this.fromArray(m.elements, index * 4);
  }
  equals(v) {
    return v.x === this._x && v.y === this._y && v.z === this._z;
  }
  fromArray(array, offset = 0) {
    this._x = Number(array[offset]);
    this._y = Number(array[offset + 1]);
    this._z = Number(array[offset + 2]);
    this.onChangeCallback();
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = Number(this._x);
    array[offset + 1] = Number(this._y);
    array[offset + 2] = Number(this._z);
    return array;
  }
  fromBufferAttribute(attribute, index) {
    this._x = attribute.array[index * 3 + 0];
    this._y = attribute.array[index * 3 + 1];
    this._z = attribute.array[index * 3 + 2];
    this.onChangeCallback();
  }
  onChange(callback) {
    this.onChangeCallback = callback;
  }
  onChangeCallback() {}
}
class Vector4 {
  constructor(x = 0, y = 0, z = 0, w = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }
  multiplyScalar(s) {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    this.w *= s;
    return this;
  }
  set(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
    return this;
  }
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    this.w = v.w;
    return this;
  }
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z + this.w * v.w;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
  }
  equals(v) {
    return v.x === this.x && v.y === this.y && v.z === this.z && v.w === this.w;
  }
  lerp(v, alpha, hz) {
    this.x = Math.lerp(v.x, this.x, alpha, hz);
    this.y = Math.lerp(v.y, this.y, alpha, hz);
    this.z = Math.lerp(v.z, this.z, alpha, hz);
    this.w = Math.lerp(v.w, this.w, alpha, hz);
    return this;
  }
  applyMatrix4(m) {
    let x = this.x;
    let y = this.y;
    let z = this.z;
    let w = this.w;
    let e = m.elements;
    this.x = e[0] * x + e[4] * y + e[8] * z + e[12] * w;
    this.y = e[1] * x + e[5] * y + e[9] * z + e[13] * w;
    this.z = e[2] * x + e[6] * y + e[10] * z + e[14] * w;
    this.w = e[3] * x + e[7] * y + e[11] * z + e[15] * w;
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this.x;
    array[offset + 1] = this.y;
    array[offset + 2] = this.z;
    array[offset + 3] = this.w;
    return array;
  }
  fromArray(array, offset = 0) {
    this.x = Number(array[offset]);
    this.y = Number(array[offset + 1]);
    this.z = Number(array[offset + 2]);
    this.w = Number(array[offset + 3]);
    return this;
  }
  set width(v) {
    this.z = v;
  }
  set height(v) {
    this.w = v;
  }
  get width() {
    return this.z;
  }
  get height() {
    return this.w;
  }
  clone() {
    return new Vector4(this.x, this.y, this.z, this.w);
  }
}
class Face3 {
  constructor(a, b, c, normal = new Vector3()) {
    this.a = a;
    this.b = b;
    this.c = c;
    this.normal = normal;
  }
}
function NoGLPolyfill() {
  this.createQuery = this.activeTexture = this.attachShader = this.bindAttribLocation = this.bindBuffer = this.bindFramebuffer = this.bindRenderbuffer = this.bindTexture = this.blendColor = this.blendEquation = this.blendEquationSeparate = this.blendFunc = this.blendFuncSeparate = this.bufferData = this.bufferSubData = this.checkFramebufferStatus = this.clear = this.clearColor = this.clearDepthf = this.clearStencil = this.colorMask = this.compileShader = this.compressedTexImage2D = this.compressedTexSubImage2D = this.copyTexImage2D = this.copyTexSubImage2D = this.createProgram = this.createShader = this.cullFace = this.deleteBuffers = this.deleteFramebuffers = this.deleteProgram = this.deleteRenderbuffers = this.deleteShader = this.deleteTextures = this.depthFunc = this.depthMask = this.depthRangef = this.detachShader = this.disable = this.disableVertexAttribArray = this.drawArrays = this.drawElements = this.enable = this.enableVertexAttribArray = this.finish = this.flush = this.framebufferRenderbuffer = this.framebufferTexture2D = this.frontFace = this.generateMipmap = this.getActiveAttrib = this.getActiveUniform = this.getAttachedShaders = this.getAttribLocation = this.getBooleanv = this.getBufferParameteriv = this.getError = this.getFloatv = this.getFramebufferAttachmentParameteriv = this.getIntegerv = this.getProgramiv = this.getProgramInfoLog = this.getRenderbufferParameteriv = this.getShaderiv = this.getShaderInfoLog = this.getShaderPrecisionFormat = this.getShaderSource = this.getString = this.getTexParameterfv = this.getTexParameteriv = this.getUniformfv = this.getUniformiv = this.getUniformLocation = this.getVertexAttribfv = this.getVertexAttribiv = this.getVertexAttribPointerv = this.isBuffer = this.isEnabled = this.isFramebuffer = this.isProgram = this.isRenderbuffer = this.isShader = this.isTexture = this.lineWidth = this.linkProgram = this.pixelStorei = this.polygonOffset = this.readPixels = this.releaseShaderCompiler = this.renderbufferStorage = this.sampleCoverage = this.scissor = this.shaderBinary = this.shaderSource = this.stencilFunc = this.stencilFuncSeparate = this.stencilMask = this.stencilMaskSeparate = this.stencilOp = this.stencilOpSeparate = this.texParameterf = this.texParameterfv = this.texParameteri = this.texParameteriv = this.texSubImage2D = this.uniform1f = this.uniform1fv = this.uniform1i = this.uniform1iv = this.uniform2f = this.uniform2fv = this.uniform2i = this.uniform2iv = this.uniform3f = this.uniform3fv = this.uniform3i = this.uniform3iv = this.uniform4f = this.uniform4fv = this.uniform4i = this.uniform4iv = this.uniformMatrix2fv = this.uniformMatrix3fv = this.uniformMatrix4fv = this.useProgram = this.validateProgram = this.vertexAttrib1f = this.vertexAttrib1fv = this.vertexAttrib2f = this.vertexAttrib2fv = this.vertexAttrib3f = this.vertexAttrib3fv = this.vertexAttrib4f = this.vertexAttrib4fv = this.vertexAttribPointer = this.viewport = this.getParameter = this.getExtension = this.drawElementsInstanced = this.drawArraysInstanced = this.vertexAttribDivisor = this.getUniformBlockIndex = this.uniformBlockBinding = this.bindBufferBase = this.createVertexArray = this.bindVertexArray = this.deleteVertexArray = this.drawBuffers = this.blitFramebuffer = this.texImage2D = this.getContextAttributes = this.isContextLost = this.clearDepth = this.depthRange = this.createTexture = this.createBuffer = this.createFramebuffer = this.createRenderbuffer = this.deleteTexture = this.deleteBuffer = this.deleteFramebuffer = this.getBufferParameter = this.getRenderbufferParameter = this.getProgramParameter = this.getVertexAttribOffset = this.getFramebufferAttachmentParemeter = this.getUniform = this.getTexParameter = this.getShaderParameter = this.getSupportedExtensions = this.activeTexture = this.attachShader = _ => {};
  this.getShaderParameter = this.getProgramParameter = function () {
    return true;
  };
}
Class(function zUtils3D() {
  function createHelpers() {
    var diff;
    var edge1;
    var edge2;
    var normal;
    var v1;
    var v0;
    Ray.prototype.intersectTriangle = (diff = new Vector3(), edge1 = new Vector3(), edge2 = new Vector3(), normal = new Vector3(), function intersectTriangle(a, b, c, backfaceCulling, target) {
      edge1.subVectors(b, a);
      edge2.subVectors(c, a);
      normal.crossVectors(edge1, edge2);
      var sign;
      var DdN = this.direction.dot(normal);
      if (DdN > 0) {
        if (backfaceCulling) {
          return null;
        }
        sign = 1;
      } else {
        if (!(DdN < 0)) {
          return null;
        }
        sign = -1;
        DdN = -DdN;
      }
      diff.subVectors(this.origin, a);
      var DdQxE2 = sign * this.direction.dot(edge2.crossVectors(diff, edge2));
      if (DdQxE2 < 0) {
        return null;
      }
      var DdE1xQ = sign * this.direction.dot(edge1.cross(diff));
      if (DdE1xQ < 0) {
        return null;
      }
      if (DdQxE2 + DdE1xQ > DdN) {
        return null;
      }
      var QdN = -sign * diff.dot(normal);
      if (QdN < 0) {
        return null;
      } else {
        return this.at(QdN / DdN, target);
      }
    });
    Mesh.prototype.raycast = function () {
      let inverseMatrix = new Matrix4();
      let ray = new Ray();
      let sphere = new Sphere();
      let vA = new Vector3();
      let vB = new Vector3();
      let vC = new Vector3();
      new Vector3();
      new Vector3();
      new Vector3();
      new Vector3();
      let uvA = new Vector2();
      let uvB = new Vector2();
      let uvC = new Vector2();
      let barycoord = new Vector3();
      let intersectionPoint = new Vector3();
      let intersectionPointWorld = new Vector3();
      function checkBufferGeometryIntersection(object, raycaster, ray, position, uv, a, b, c) {
        vA.fromBufferAttribute(position, a);
        vB.fromBufferAttribute(position, b);
        vC.fromBufferAttribute(position, c);
        if (object.raycastLimit) {
          let {
            radiusSq: radiusSq,
            position: position
          } = object.raycastLimit;
          if (vA.distanceToSquared(position) > radiusSq) {
            return;
          }
        }
        let intersection = function checkIntersection(object, shader, raycaster, ray, pA, pB, pC, point) {
          let intersect;
          intersect = shader.side === Shader.BACK_SIDE ? ray.intersectTriangle(pC, pB, pA, true, point) : ray.intersectTriangle(pA, pB, pC, shader.side !== Shader.DOUBLE_SIDE, point);
          if (intersect === null) {
            return null;
          }
          intersectionPointWorld.copy(point);
          intersectionPointWorld.applyMatrix4(object.matrixWorld);
          let distance = raycaster.ray.origin.distanceTo(intersectionPointWorld);
          if (distance < raycaster.near || distance > raycaster.far) {
            return null;
          } else {
            return {
              distance: distance,
              point: intersectionPointWorld.clone(),
              object: object
            };
          }
        }(object, object.shader, raycaster, ray, vA, vB, vC, intersectionPoint);
        if (intersection) {
          if (uv) {
            uvA.fromBufferAttribute(uv, a);
            uvB.fromBufferAttribute(uv, b);
            uvC.fromBufferAttribute(uv, c);
            intersection.uv = function uvIntersection(point, p1, p2, p3, uv1, uv2, uv3) {
              Triangle.getBarycoord(point, p1, p2, p3, barycoord);
              uv1.multiplyScalar(barycoord.x);
              uv2.multiplyScalar(barycoord.y);
              uv3.multiplyScalar(barycoord.z);
              uv1.add(uv2).add(uv3);
              return uv1.clone();
            }(intersectionPoint, vA, vB, vC, uvA, uvB, uvC);
          }
          let face = new Face3(a, b, c);
          Triangle.getNormal(vA, vB, vC, face.normal);
          intersection.face = face;
        }
        return intersection;
      }
      return function raycast(raycaster, intersects) {
        let intersection;
        let a;
        let b;
        let c;
        let geometry = this.geometry;
        let shader = this.shader;
        let matrixWorld = this.matrixWorld;
        if (shader === undefined) {
          return;
        }
        if (geometry.boundingSphere === null) {
          geometry.computeBoundingSphere();
        }
        if (this.scale.x == 0) {
          return;
        }
        if (this.staticRaycast) {
          if (!this.raySphere) {
            this.raySphere = new Sphere();
            this.raySphere.copy(geometry.boundingSphere);
            this.raySphere.applyMatrix4(matrixWorld);
          }
          if (this.raycastNeedsUpdate) {
            this.raySphere.copy(geometry.boundingSphere);
            this.raySphere.applyMatrix4(matrixWorld);
            this.raycastNeedsUpdate = false;
          }
          if (raycaster.ray.intersectsSphere(this.raySphere) === false) {
            return;
          }
        } else {
          sphere.copy(geometry.boundingSphere);
          sphere.applyMatrix4(matrixWorld);
          if (raycaster.ray.intersectsSphere(sphere) === false) {
            return;
          }
        }
        inverseMatrix.getInverse(matrixWorld);
        ray.copy(raycaster.ray).applyMatrix4(inverseMatrix);
        if (geometry.boundingBox !== null && ray.intersectsBox(geometry.boundingBox) === false) {
          return;
        }
        let i;
        let l;
        let index = geometry.index;
        let position = geometry.attributes.position;
        let uv = geometry.attributes.uv;
        if (index !== null) {
          i = 0;
          l = index.length;
          for (; i < l; i += 3) {
            a = index[i];
            b = index[i + 1];
            c = index[i + 2];
            intersection = checkBufferGeometryIntersection(this, raycaster, ray, position, uv, a, b, c);
            if (intersection) {
              intersection.faceIndex = Math.floor(i / 3);
              intersects.push(intersection);
            }
          }
        } else if (position !== undefined) {
          i = 0;
          l = position.count;
          for (; i < l; i += 3) {
            a = i;
            b = i + 1;
            c = i + 2;
            intersection = checkBufferGeometryIntersection(this, raycaster, ray, position, uv, a, b, c);
            if (intersection) {
              intersection.faceIndex = Math.floor(i / 3);
              intersects.push(intersection);
            }
          }
        }
      };
    }();
    Triangle.prototype.closestPointToPoint = function () {
      let plane = new Plane();
      let edgeList = [new Line3(), new Line3(), new Line3()];
      let projectedPoint = new Vector3();
      let closestPoint = new Vector3();
      return function closestPointToPoint(point, target = new Vector3()) {
        let minDistance = Infinity;
        plane.setFromCoplanarPoints(this.a, this.b, this.c);
        plane.projectPoint(point, projectedPoint);
        if (this.containsPoint(projectedPoint) === true) {
          target.copy(projectedPoint);
        } else {
          edgeList[0].set(this.a, this.b);
          edgeList[1].set(this.b, this.c);
          edgeList[2].set(this.c, this.a);
          for (let index = 0; index < edgeList.length; index++) {
            edgeList[index].closestPointToPoint(projectedPoint, true, closestPoint);
            let distance = projectedPoint.distanceToSquared(closestPoint);
            if (distance < minDistance) {
              minDistance = distance;
              target.copy(closestPoint);
            }
          }
        }
        return target;
      };
    }();
    Points.prototype.raycast = function () {
      let inverseMatrix = new Matrix4();
      let ray = new Ray();
      let sphere = new Sphere();
      return function raycast(raycaster, intersects) {
        let object = this;
        let geometry = this.geometry;
        let matrixWorld = this.matrixWorld;
        let threshold = raycaster.params.Points.threshold;
        if (geometry.boundingSphere === null) {
          geometry.computeBoundingSphere();
        }
        sphere.copy(geometry.boundingSphere);
        sphere.applyMatrix4(matrixWorld);
        sphere.radius += threshold;
        if (raycaster.ray.intersectsSphere(sphere) === false) {
          return;
        }
        inverseMatrix.getInverse(matrixWorld);
        ray.copy(raycaster.ray).applyMatrix4(inverseMatrix);
        let localThreshold = threshold / ((this.scale.x + this.scale.y + this.scale.z) / 3);
        let localThresholdSq = localThreshold * localThreshold;
        let position = new Vector3();
        let intersectPoint = new Vector3();
        function testPoint(point, index) {
          let rayPointDistanceSq = ray.distanceSqToPoint(point);
          if (rayPointDistanceSq < localThresholdSq) {
            ray.closestPointToPoint(point, intersectPoint);
            intersectPoint.applyMatrix4(matrixWorld);
            let distance = raycaster.ray.origin.distanceTo(intersectPoint);
            if (distance < raycaster.near || distance > raycaster.far) {
              return;
            }
            intersects.push({
              distance: distance,
              distanceToRay: Math.sqrt(rayPointDistanceSq),
              point: intersectPoint.clone(),
              index: index,
              face: null,
              object: object
            });
          }
        }
        let index = geometry.index;
        let positions = geometry.attributes.position.array;
        if (index !== null) {
          let indices = index.array;
          for (let index = 0, il = indices.length; index < il; index++) {
            let a = indices[index];
            position.fromArray(positions, a * 3);
            testPoint(position, a);
          }
        } else {
          for (let index = 0, l = positions.length / 3; index < l; index++) {
            position.fromArray(positions, index * 3);
            testPoint(position, index);
          }
        }
      };
    }();
    Object.assign(Triangle, {
      getNormal: (v0 = new Vector3(), function getNormal(a, b, c, target = new Vector3()) {
        target.subVectors(c, b);
        v0.subVectors(a, b);
        target.cross(v0);
        var targetLengthSq = target.lengthSq();
        if (targetLengthSq > 0) {
          return target.multiplyScalar(1 / Math.sqrt(targetLengthSq));
        } else {
          return target.set(0, 0, 0);
        }
      }),
      getBarycoord: function () {
        var v0 = new Vector3();
        var v1 = new Vector3();
        var v2 = new Vector3();
        return function getBarycoord(point, a, b, c, target = new Vector3()) {
          v0.subVectors(c, a);
          v1.subVectors(b, a);
          v2.subVectors(point, a);
          var dot00 = v0.dot(v0);
          var dot01 = v0.dot(v1);
          var dot02 = v0.dot(v2);
          var dot11 = v1.dot(v1);
          var dot12 = v1.dot(v2);
          var denom = dot00 * dot11 - dot01 * dot01;
          if (denom === 0) {
            return target.set(-2, -1, -1);
          }
          var invDenom = 1 / denom;
          var u = (dot11 * dot02 - dot01 * dot12) * invDenom;
          var v = (dot00 * dot12 - dot01 * dot02) * invDenom;
          return target.set(1 - u - v, v, u);
        };
      }(),
      getUV: function () {
        let _v3 = new Vector3();
        return function getUV(point, p1, p2, p3, uv1, uv2, uv3, target) {
          this.getBarycoord(point, p1, p2, p3, _v3);
          target.set(0, 0);
          target.addScaledVector(uv1, _v3.x);
          target.addScaledVector(uv2, _v3.y);
          target.addScaledVector(uv3, _v3.z);
          return target;
        };
      }(),
      containsPoint: (v1 = new Vector3(), function containsPoint(point, a, b, c) {
        Triangle.getBarycoord(point, a, b, c, v1);
        return v1.x >= 0 && v1.y >= 0 && v1.x + v1.y <= 1;
      })
    });
  }
  Math.euclideanModulo = function (n, m) {
    return (n % m + m) % m;
  };
  Math.isPowerOf2 = function (width, height) {
    let test = value => (value & value - 1) == 0;
    return test(width) && test(height);
  };
  Math.floorPowerOf2 = function (value) {
    return Math.pow(2, Math.floor(Math.log(value) / Math.LN2));
  };
  Math.ceilPowerOf2 = function (value) {
    return Math.pow(2, Math.ceil(Math.log(value) / Math.LN2));
  };
  this.LOCAL = window.Hydra && Hydra.LOCAL;
  Geometry.createAttributes = function (geom) {
    let attributes = {};
    let handler = {
      set(target, property, value) {
        target[property] = value;
        geom._attributeKeys.length = 0;
        geom._attributeValues.length = 0;
        for (let key in attributes) {
          geom._attributeKeys.push(key);
          geom._attributeValues.push(attributes[key]);
        }
        return true;
      }
    };
    geom._attributeKeys = [];
    geom._attributeValues = [];
    return new Proxy(attributes, handler);
  };
  Geometry.TYPED_ARRAYS = {
    Int8Array: Int8Array,
    Uint8Array: Uint8Array,
    Uint8ClampedArray: Uint8ClampedArray,
    Int16Array: Int16Array,
    Uint16Array: Uint16Array,
    Int32Array: Int32Array,
    Uint32Array: Uint32Array,
    Float32Array: Float32Array,
    Float64Array: Float64Array
  };
  Geometry.arrayNeedsUint32 = function (array) {
    for (let index = array.length - 1; index >= 0; --index) {
      if (array[index] > 65535) {
        return true;
      }
    }
    return false;
  };
  Geometry.TYPES = {
    SphereGeometry: SphereGeometry,
    IcosahedronGeometry: IcosahedronGeometry,
    BoxGeometry: BoxGeometry,
    PlaneGeometry: PlaneGeometry,
    CylinderGeometry: CylinderGeometry
  };
  Matrix4.prototype.isMatrix4 = true;
  Matrix3.prototype.isMatrix3 = true;
  Vector3.prototype.isVector3 = true;
  Vector3D.prototype.isVector3 = true;
  Vector2.prototype.isVector2 = true;
  CameraBase3D.prototype.isCamera = true;
  PerspectiveCamera.prototype.isPerspective = true;
  Scene.FRONT_TO_BACK = "sort_front_to_back";
  Scene.FRONT_TO_BACK_BOUNDING = "sort_front_to_back_bounding";
  if (window.THREAD) {
    Shader = {
      FRONT_SIDE: "shader_front_side",
      BACK_SIDE: "shader_back_side",
      DOUBLE_SIDE: "shader_double_side"
    };
  }
  if (window.MatrixWasm) {
    MatrixWasm.ready().then(createHelpers);
  } else {
    createHelpers();
  }
}, "static");
Class(function FXLayer(_parentNuke, _type, _preventDrawBuffers = false) {
  Inherit(this, Component);
  var _nuke;
  var _rt;
  var _this = this;
  var _scene = new Scene();
  var _objects = [];
  var _textureIndex = -1;
  var _visible = true;
  var _id = Utils.timestamp();
  var _name = Utils.getConstructorName(_this);
  var _useDrawBuffers = !_preventDrawBuffers;
  this.resolution = 1;
  this.enabled = true;
  this.renderShadows = true;
  const CLEAR_COLOR = [0, 0, 0, 1];
  function resizeHandler() {
    if (_rt.setSize) {
      _rt.setSize(_nuke.stage.width * _this.resolution * _nuke.dpr, _nuke.stage.height * _this.resolution * _nuke.dpr);
    }
  }
  FXLayer.exists = true;
  this.set("visible", v => _this.scene.visible = _visible = v);
  this.get("visible", _ => _visible);
  this.onInvisible = function () {
    _this.scene.visible = false;
  };
  this.onVisible = function () {
    _this.scene.visible = true;
  };
  this.create = function (nuke = World.NUKE, type, rt) {
    if (!nuke) {
      return;
    }
    let format;
    let manualRender;
    let mipmaps;
    _useDrawBuffers = nuke.useDrawBuffers;
    if (type && typeof type == "object") {
      if (typeof type.useDrawBuffers == "boolean") {
        _useDrawBuffers = type.useDrawBuffers;
      }
      format = type.format;
      manualRender = type.manualRender;
      mipmaps = type.mipmaps;
      rt ||= type.rt;
      type = type.type;
    }
    _this.rtType = type || Texture.UNSIGNED_BYTE;
    _this.rtFormat = format || Texture.RGBFormat;
    _this.rtMipmaps = mipmaps;
    (_this = this).scene = _scene;
    _nuke = _this.initClass(Nuke, nuke.stage, {
      renderer: nuke.renderer,
      camera: nuke.camera,
      scene: _scene,
      dpr: nuke.dpr,
      useDrawBuffers: false
    });
    _parentNuke = _this.parent.nuke || nuke;
    _nuke.parentNuke = _parentNuke;
    _this.nuke = _nuke;
    (function initRT(rt) {
      if (_useDrawBuffers) {
        let texture = new Texture();
        texture.minFilter = Texture.LINEAR;
        texture.magFilter = Texture.LINEAR;
        texture.format = Texture.RGBAFormat;
        if (_this.rtType) {
          texture.type = _this.rtType;
        }
        if (_this.rtFormat) {
          texture.format = _this.rtFormat;
        }
        if (_this.rtMipmaps) {
          texture.generateMipmaps = true;
          texture.minFilter = texture.magFilter = Texture.LINEAR_MIPMAP;
        } else {
          texture.generateMipmaps = false;
        }
        if (texture.type == Texture.FLOAT) {
          texture.format = Texture.RGBAFormat;
        }
        texture.wrapS = texture.wrapT = Texture.CLAMP_TO_EDGE;
        texture.fxLayer = _this;
        _this.textureIndex = _textureIndex = _parentNuke.attachDrawBuffer(texture);
        _rt = {
          texture: texture
        };
      } else {
        if (_this.rtType && _this.rtType == Texture.FLOAT && Device.system.os == "ios") {
          _this.rtType = Texture.HALF_FLOAT;
        }
        _rt = rt || Utils3D.createRT(Math.round(_nuke.stage.width * _this.resolution * _nuke.dpr), Math.round(_nuke.stage.height * _this.resolution * _nuke.dpr), _this.rtType, _this.rtFormat);
        if (_this.rtMipmaps) {
          _rt.texture.minFilter = _rt.texture.magFilter = Texture.LINEAR_MIPMAP;
          _rt.texture.generateMipmaps = true;
        } else {
          _rt.texture.generateMipmaps = false;
        }
      }
      _this.rt = _rt;
      _this.nuke.setSize(_rt.width, _rt.height);
    })(rt);
    (function addListeners() {
      _this.events.sub(Events.RESIZE, resizeHandler);
    })();
    if (!manualRender && !FXScene.manualRender) {
      _this.startRender(_ => _this.draw(), nuke);
    }
  };
  this.addObject = this.add = function (object) {
    if (_nuke) {
      if (!_useDrawBuffers) {
        let clone = object.clone();
        object["clone_" + _id] = clone;
        _scene.add(clone);
        _objects.push(object);
        if (object.shader) {
          (function editShader(mesh) {
            let modifyShader = (shader, name) => {
              let fs = shader._fragmentShader;
              if (!fs) {
                return;
              }
              let marker = "#drawbuffer " + name;
              if (fs.includes(marker)) {
                let split = fs.split(marker + " ");
                fs = split.join("");
              }
              while (fs.includes("#drawbuffer")) {
                fs = fs.split("\n");
                for (let index = 0; index < fs.length; index++) {
                  if (fs[index].includes("#drawbuffer")) {
                    fs[index] = "";
                  }
                }
                fs = fs.join("\n");
              }
              shader.fragmentShader = fs;
            };
            let applyShadow = (shader, bool) => {
              let fs = shader.fragmentShader;
              if (fs) {
                while (fs.includes("#applyShadow")) {
                  fs = fs.split("\n");
                  for (let index = 0; index < fs.length; index++) {
                    if (bool) {
                      if (fs[index].includes("#applyShadow")) {
                        fs[index] = fs[index].replace("#applyShadow", "");
                      }
                    } else if (fs[index].includes("#applyShadow")) {
                      fs[index] = "";
                    }
                  }
                  fs = fs.join("\n");
                }
                shader.fragmentShader = fs;
              }
            };
            mesh.shader._fragmentShader ||= mesh.shader.fragmentShader;
            modifyShader(mesh.shader, "Color");
            let shader = mesh.shader.clone(!_this.renderShadows, `-${_this.name || _name}`);
            modifyShader(shader, _this.name || _name);
            applyShadow(shader, _this.renderShadows);
            applyShadow(mesh.shader, true);
            mesh.shader.copyUniformsTo(shader, true);
            mesh.shader = shader;
          })(clone);
        }
        while (clone.children.length) {
          clone.remove(clone.children[0]);
        }
        return clone;
      }
      if (object.shader && object.shader.fragmentShader) {
        (function editDBShader(mesh) {
          const WEBGL2 = Renderer.type == Renderer.WEBGL2;
          let modifyMarker = (fs, name, index) => {
            if (WEBGL2) {
              if (fs.includes("layout(location=0) out vec4 reflectionsData")) {
                return fs;
              }
              if (!fs.includes(`layout(location=${index})`)) {
                let mainAt = (fs = fs.replace("out vec4 FragColor;", "")).indexOf("void main()");
                let before = fs.slice(0, mainAt);
                let after = fs.slice(mainAt);
                fs = `${before}layout(location=${index}) out vec4 ${name};\n${after}`;
              }
            }
            let marker = "#drawbuffer " + name;
            if (fs.includes(marker)) {
              let split = fs.split(marker + " ");
              let finalOut = WEBGL2 ? name : `gl_FragData[${index}]`;
              for (let index = 1; index < split.length; ++index) {
                split[index] = split[index].replace("gl_FragColor", finalOut);
              }
              fs = split.join("");
            }
            while (fs.includes("#applyShadow")) {
              fs = fs.split("\n");
              for (let index = 0; index < fs.length; index++) {
                if (fs[index].includes("#applyShadow")) {
                  fs[index] = fs[index].replace("#applyShadow", "");
                }
              }
              fs = fs.join("\n");
            }
            return fs;
          };
          let shader = mesh.shader;
          let fs = shader.fragmentShader;
          let name = _this.name || _name;
          if (!WEBGL2 || !fs.includes("location=0")) {
            fs = modifyMarker(fs, "Color", 0);
          }
          fs = modifyMarker(fs, name, _textureIndex);
          shader.fragmentShader = fs;
        })(object);
        object.shader._attachmentData = {
          format: _this.rtFormat,
          type: _this.rtType,
          attachments: _parentNuke.attachments
        };
      }
    }
  };
  this.removeObject = function (object) {
    if (_nuke) {
      _scene.remove(object["clone_" + _id]);
      _objects.remove(object);
      delete object["clone_" + _id];
    }
  };
  this.render = this.draw = function (stage, camera) {
    if (!_nuke || !_this.enabled || _useDrawBuffers) {
      return;
    }
    if (!_parentNuke.enabled || !_objects.length) {
      return;
    }
    const oldClear = Renderer.CLEAR;
    Renderer.CLEAR = CLEAR_COLOR;
    if (stage) {
      _nuke.stage = stage;
      _this.setSize(stage.width, stage.height);
    }
    _nuke.camera = camera || _nuke.parentNuke.camera;
    if (!_this.renderShadows) {
      _nuke.renderer.overridePreventShadows = true;
    }
    for (let index = _objects.length - 1; index > -1; index--) {
      let obj = _objects[index];
      let clone = obj["clone_" + _id];
      if (_this.forceVisible) {
        clone.visible = true;
      } else {
        clone.visible = obj.determineVisible();
      }
      if (clone.visible) {
        obj.updateMatrixWorld();
        if (!obj.ignoreMatrix) {
          Utils3D.decompose(obj, clone);
        }
      }
    }
    _nuke.rtt = _rt;
    _nuke.render();
    RenderStats.update("FXLayer");
    _nuke.renderer.overridePreventShadows = false;
    Renderer.CLEAR = oldClear;
  };
  this.addPass = function (pass) {
    if (_nuke) {
      _nuke.add(pass);
    }
  };
  this.removePass = function (pass) {
    if (_nuke) {
      _nuke.remove(pass);
    }
  };
  this.setSize = function (width, height) {
    if (_nuke) {
      if (_rt.width != width || _rt.height != height) {
        _this.events.unsub(Events.RESIZE, resizeHandler);
        if (_rt) {
          _rt.setSize(width * _this.resolution * _nuke.dpr, height * _this.resolution * _nuke.dpr);
        }
        _nuke.setSize(width * _this.resolution * _nuke.dpr, height * _this.resolution * _nuke.dpr);
      }
    }
  };
  this.setDPR = function (dpr) {
    if (_nuke) {
      _nuke.dpr = dpr;
      resizeHandler();
    }
  };
  this.setResolution = function (resolve) {
    _this.resolution = resolve;
    resizeHandler();
  };
  this.getObjects = function () {
    return _objects;
  };
  this.useRT = function (rt) {
    _rt = _this.rt = rt;
  };
  this.getName = function () {
    return _this.name || _name;
  };
  if (_parentNuke instanceof Nuke) {
    this.create(_parentNuke, _type);
  }
  if (_parentNuke.isAppState) {
    let config = _parentNuke;
    this.create(_this.parent.nuke || config.nuke, config);
    this.name = config.name;
  }
});
Namespace("FX");
Class(function FXScene(_parentNuke, _type, ...rest) {
  Inherit(this, Component);
  var _nuke;
  var _rt;
  var _rtPool;
  var _showManualRenderWarning;
  var _this = this;
  var _scene = new Scene();
  var _id = Utils.timestamp();
  var _objects = [];
  var _renderTime = Render.TIME;
  var _visible = true;
  function resizeHandler() {
    if (_rt.setSize) {
      _rt.setSize(_nuke.stage.width * _this.resolution * _nuke.dpr, _nuke.stage.height * _this.resolution * _nuke.dpr);
    }
    _this.nuke.setSize(_rt.width, _rt.height);
    _this.width = _rt.width;
    _this.height = _rt.height;
  }
  this.resolution = 1;
  this.autoVisible = true;
  this.enabled = true;
  this.scene = _scene;
  this.renderShadows = true;
  this.set("visible", v => {
    if (_this.scene) {
      _this.scene.visible = _visible = v;
      _this.onFXSceneVisibility?.(v);
    }
  });
  this.get("visible", _ => _visible);
  this.onInvisible = this.fxInvisible = function () {
    if (this.scene.visible) {
      this.scene.visible = false;
      _this.flag("needsOnVisible", true);
    }
    if (_rtPool) {
      _rtPool.putRT(_this.rt);
    }
  };
  this._bindOnDestroy(function () {
    if (_rtPool) {
      _rtPool.putRT(_this.rt);
    }
  });
  this.onVisible = this.fxVisible = function () {
    if (_this.flag("needsOnVisible")) {
      this.scene.visible = true;
      _this.flag("needsOnVisible", false);
    }
    if (_rtPool) {
      _this.useRT(_rtPool.getRT());
      resizeHandler();
    }
  };
  this.create = function (nuke = World.NUKE, rt, options) {
    if (!_this.nuke) {
      if (rt instanceof RTPool) {
        rt = (_rtPool = rt).nullRT;
      }
      if (nuke instanceof RTPool) {
        options = rt;
        rt = (_rtPool = nuke).nullRT;
        nuke = World.NUKE;
      } else if (rt && typeof rt == "object") {
        if (!rt.isRT) {
          options = rt;
          rt = undefined;
        }
      } else if (!!nuke && !(nuke instanceof Nuke)) {
        options = nuke;
        nuke = World.NUKE;
      }
      options ||= {};
      _this.rtFormat = options.format || Texture.RGBFormat;
      _this.rtType = options.type || Texture.UNSIGNED_BYTE;
      if (options.vr || options.vrMode) {
        _this.vrRT = RenderManager.type == RenderManager.VR;
      }
      if (options.parentNuke) {
        nuke = options.parentNuke;
      }
      (_this = this).scene = _scene;
      _this.nuke = _nuke = _this.initClass(Nuke, nuke.stage, {
        renderer: nuke.renderer,
        camera: nuke.camera,
        scene: _scene,
        dpr: nuke.dpr,
        format: options.format,
        vrRT: _this.vrRT,
        multisample: options.multisample,
        samplesAmount: options.samplesAmount
      });
      _scene.nuke = _nuke;
      (function initRT(rt, options = {}) {
        if (options.type == Texture.FLOAT) {
          options.format = Texture.RGBAFormat;
          if (Device.system.os == "ios") {
            options.type = Texture.HALF_FLOAT;
            options.minFilter = Texture.NEAREST;
            options.magFilter = Texture.NEAREST;
          }
        }
        const RT = _this.nuke.useDrawBuffers && options.multiRenderTarget ? MultiRenderTarget : RenderTarget;
        _this.width = _nuke.stage.width * _this.resolution * _nuke.dpr;
        _this.height = _nuke.stage.height * _this.resolution * _nuke.dpr;
        let magFilter = Texture.LINEAR;
        let minFilter = options.mipmaps ? Texture.LINEAR_MIPMAP : Texture.LINEAR;
        _rt = rt || new RT(_this.width, _this.height, Object.assign({
          minFilter: minFilter,
          magFilter: magFilter,
          generateMipmaps: options.mipmaps || false
        }, options));
        _nuke.rtt = _this.rt = _rt;
        _rt.fxscene = _this;
        if (_this.vrRT) {
          _rt.vrRT = true;
        }
      })(rt, options);
      if (rt) {
        _this.flag("recycle_rt", true);
      } else {
        (function addListeners() {
          _this.events.sub(Events.RESIZE, resizeHandler);
        })();
      }
      if (FXScene.onCreate) {
        FXScene.onCreate(_this);
      }
      if (!options.manualRender && !_this.manualRender && !FXScene.manualRender) {
        if (Hydra.LOCAL) {
          _showManualRenderWarning = true;
        }
        if (_this.vrRT) {
          _this.startRender(({
            view: view
          }) => {
            if (view === 0 && !_this.manualRender) {
              _this.draw();
            }
          }, RenderManager.EYE_RENDER);
        } else {
          _this.startRender(_ => {
            if (!_this.manualRender) {
              _this.draw();
            }
          }, nuke);
        }
      }
    }
  };
  this.onDestroy = this.fxDestroy = function () {
    _this.scene.deleted = true;
    if (_this.flag("recycle_rt")) {
      if (_rtPool && _rt) {
        _rtPool.putRT(_rt);
      }
    } else if (_rt && _rt.destroy) {
      _rt.destroy();
    }
  };
  this.setSize = function (width, height, exact) {
    if (_nuke) {
      if (!exact) {
        width = width * _this.resolution * _nuke.dpr;
        height = height * _this.resolution * _nuke.dpr;
      }
      if (_rt.width != width || _rt.height != height) {
        _this.events.unsub(Events.RESIZE, resizeHandler);
        _this.width = width;
        _this.height = height;
        if (_rt) {
          _rt.setSize(_this.width, _this.height);
        }
        _nuke.setSize(_this.width, _this.height);
      }
    }
  };
  this.add = this.addObject = function (object) {
    if (!object.shader) {
      return;
    }
    if (!object) {
      return console.error("FXScene addObject undefined!");
    }
    let clone = object.clone();
    object["clone_" + _id] = clone;
    _scene.add(clone);
    _objects.push(object);
    object.shader._attachmentData = {
      format: _this.rtFormat,
      type: _this.rtType,
      attachments: 1
    };
    while (clone.children.length) {
      clone.remove(clone.children[0]);
    }
    return clone;
  };
  this.removeObject = function (object) {
    _scene.remove(object["clone_" + _id]);
    _objects.remove(object);
    delete object["clone_" + _id];
  };
  this.setScissor = function (x, y, w, h, invert) {
    if (x === null) {
      this.scissor = this.rt.scissor = null;
      return;
    }
    let width = _rt.width;
    let height = _rt.height;
    this.scissor ||= new Vector4();
    this.scissor.x = x * width;
    this.scissor.y = invert ? y * height : height - h * height - y * height;
    this.scissor.width = w * width;
    this.scissor.height = h * height;
    this.rt.scissor = this.scissor;
  };
  this.render = this.draw = function (stage, camera) {
    if (_this.preventRender) {
      return;
    }
    if (_this.isVrWorldMode) {
      if (_this.onBeforeRender) {
        _this.onBeforeRender();
      }
      return;
    }
    if (!_this.manualRender && Render.TIME - _renderTime < 1000 / Render.REFRESH_RATE / 2) {
      if (_showManualRenderWarning) {
        console.warn(`FXScene ${Utils.getConstructorName(_this)} rendering early (${Math.round(Render.TIME - _renderTime, 3)}ms elapsed, expected ~${Math.round(1000 / Render.REFRESH_RATE, 3)}ms. Set manualRender option if using own render loop.`);
        _showManualRenderWarning = false;
      }
      return;
    }
    _renderTime = Render.TIME;
    if (_this.isVrSceneMode) {
      let rt = World.NUKE.enabled && World.NUKE.passes.length ? World.NUKE.rttBuffer : undefined;
      let autoClear = _nuke.renderer.autoClear;
      _nuke.renderer.autoClear = false;
      _nuke.renderer.clearDepth(rt);
      if (_this.onBeforeRender) {
        _this.onBeforeRender();
      }
      _nuke.renderer.render(_scene, _nuke.camera, rt);
      _nuke.renderer.autoClear = autoClear;
      return;
    }
    if (stage) {
      _this.events.unsub(Events.RESIZE, resizeHandler);
      _this.nuke.stage = stage;
      _this.setSize(stage.width, stage.height);
    }
    if (camera) {
      _this.nuke.camera = camera;
    }
    let clearColor = null;
    let alpha = 1;
    if (_this.clearColor) {
      clearColor = _nuke.renderer.getClearColor().getHex();
      _nuke.renderer.setClearColor(_this.clearColor);
    }
    if (_this.clearAlpha > -1) {
      alpha = _nuke.renderer.getClearAlpha();
      _nuke.renderer.setClearAlpha(_this.clearAlpha);
    }
    if (!_this.renderShadows) {
      _nuke.renderer.overridePreventShadows = true;
    }
    for (let index = _objects.length - 1; index > -1; index--) {
      let obj = _objects[index];
      let clone = obj["clone_" + _id];
      if (_this.forceVisible || obj.cloneVisible) {
        clone.visible = typeof clone.isVisible != "boolean" || clone.isVisible;
      } else {
        clone.visible = obj.determineVisible();
      }
      if (clone.visible) {
        obj.updateMatrixWorld(obj.visible === false || undefined);
        if (!obj.ignoreMatrix) {
          Utils3D.decompose(obj, clone);
          if (clone.overrideScale) {
            clone.scale.setScalar(clone.overrideScale);
          }
        }
      }
    }
    if (!_this.preventRTDraw) {
      RenderStats.update("FXScene", 1, _this);
      if (_this.onBeforeRender) {
        _this.onBeforeRender();
      }
      _nuke.rtt = _rt;
      _nuke.render();
    }
    _nuke.renderer.overridePreventShadows = false;
    if (_this.clearColor) {
      _nuke.renderer.setClearColor(clearColor);
    }
    if (_this.clearAlpha > -1) {
      _nuke.renderer.setClearAlpha(_this.clearAlpha);
    }
    RenderManager.fire(_this);
  };
  this.setDPR = function (dpr) {
    if (_nuke) {
      _nuke.dpr = dpr;
      resizeHandler();
      return _this;
    } else {
      return _this;
    }
  };
  this.addPass = function (pass) {
    if (_nuke) {
      _nuke.add(pass);
    }
  };
  this.removePass = function (pass) {
    if (_nuke) {
      _nuke.remove(pass);
    }
  };
  this.setResolution = function (resolve) {
    _this.resolution = resolve;
    _rt.vrRT &&= resolve;
    resizeHandler();
    return this;
  };
  this.useRT = function (rt) {
    _rt = _this.rt = rt;
    if (_this.vrRT) {
      rt.vrRT = true;
    }
  };
  this.upload = function () {
    if (_rt) {
      _rt.upload();
    }
  };
  this.useCamera = function (camera) {
    if (_this.nuke) {
      _this.nuke.camera = camera.camera || camera;
    }
  };
  this.useScene = function (scene) {
    _this.nuke.scene = scene;
  };
  this.vrWorldMode = function () {
    _this.isVrWorldMode = true;
    _this.group = new Group();
    for (let index = 0; index < this.scene.children.length; index++) {
      this.group.add(this.scene.children[index]);
    }
    _scene = _this.scene = _this.group;
    World.SCENE.add(_this.group);
  };
  this.vrSceneMode = function () {
    _this.isVrSceneMode = true;
    World.NUKE.autoClear = false;
    RenderManager.renderer.autoClear = false;
  };
  this.createDepthTexture = function (useRTTBuffer) {
    if (!_this.depthTexture) {
      if (_this.nuke.passes.length || useRTTBuffer) {
        _this.nuke.rttBuffer.createDepthTexture();
        _this.depthTexture = _this.nuke.rttBuffer.depth;
      } else {
        _this.rt.createDepthTexture();
        _this.depthTexture = _this.rt.depth;
      }
    }
    return _this.depthTexture;
  };
  if (_parentNuke instanceof Nuke) {
    this.create(_parentNuke, _type, ...rest);
  }
});
Class(function FXSceneCompositor(_shader, _options = {}) {
  Inherit(this, Object3D);
  const _this = this;
  var _basicShader;
  function decorateShader(shader) {
    shader.addUniforms({
      tFrom: {
        value: null
      },
      tTo: {
        value: null
      },
      uTransition: {
        value: 0
      }
    });
  }
  function loop() {
    _this.mesh.shader = _shader.uniforms.uTransition.value > 0 ? _shader : _basicShader;
    if (_shader.uniforms.uTransition.value >= 1) {
      _this.mesh.shader = _basicShader;
      _basicShader.set("tMap", _shader.get("tTo"));
      _shader.set("uTransition", 0);
    }
  }
  (function initOptions() {
    if (_options === null || _options instanceof Texture || _options.texture || _options.rt && _options.rt.texture) {
      _options = {
        startTexture: _options
      };
    }
  })();
  decorateShader(_shader);
  (function initMesh() {
    let uniforms = {
      tMap: {
        value: _options.startTexture || null
      }
    };
    if (_options.basicShader) {
      (_basicShader = _options.basicShader).addUniforms(uniforms);
    } else {
      _basicShader = _this.initClass(Shader, "ScreenQuad", uniforms);
    }
    _this.mesh = new Mesh(World.QUAD, _basicShader);
    _this.mesh.frustumCulled = false;
    _this.add(_this.mesh);
  })();
  _this.startRender(loop);
  this.useShader = function (shader) {
    _shader = shader;
    decorateShader(shader);
  };
  this.useBasicShader = function (shader) {
    _basicShader.copyUniformsTo(shader, true);
    _basicShader = shader;
  };
  this.swap = function (showTransition) {
    if (showTransition) {
      _this.mesh.shader = _shader;
    } else {
      _basicShader.set("tMap", _shader.get("tTo"));
      _this.mesh.shader = _basicShader;
      _shader.set("tFrom", _basicShader.get("tMap"));
    }
  };
  this.set("manual", v => {
    if (v) {
      _this.stopRender(loop);
    } else {
      _this.startRender(loop);
    }
  });
  this.transition = async function (texture, time, ease, delay) {
    if (_this.parent.lock) {
      _this.parent.lock();
    }
    let from = _shader.get("tFrom");
    _shader.set("tTo", texture);
    texture.visible = true;
    if (from) {
      await _shader.tween("uTransition", 1, time, ease, delay).promise();
    } else {
      _shader.set("uTransition", 1);
    }
    if (from) {
      from.visible = false;
    }
    _shader.set("tFrom", texture);
    if (_this.parent.unlock) {
      _this.parent.unlock();
    }
  };
});
Class(function FXStencil() {
  Inherit(this, Component);
  const _this = this;
  var _nuke;
  function render() {
    _nuke ||= function findNuke() {
      let p = _this.mesh._parent;
      while (p) {
        if (p instanceof Scene) {
          return p.nuke;
        }
        p = p._parent;
      }
    }();
    let autoClear = World.RENDERER.autoClear;
    World.RENDERER.autoClear = false;
    if (_this.enabled) {
      if (_this.onBeforeMaskRendered) {
        _this.onBeforeMaskRendered();
      }
      World.RENDERER.setupStencilMask();
      World.RENDERER.render(_this.mask, _nuke.camera, "stencil");
      if (_this.onAfterMaskRendered) {
        _this.onAfterMaskRendered();
      }
      World.RENDERER.setupStencilDraw(_this.mode);
    }
    World.RENDERER.render(_this.scene, _nuke.camera, "stencil");
    World.RENDERER.autoClear = autoClear;
    World.RENDERER.clearStencil();
  }
  this.mesh = new Mesh(World.PLANE, Utils3D.getTestShader());
  this.scene = new Scene();
  this.mask = new Scene();
  this.mode = "inside";
  this.enabled = true;
  _this.mesh.shader.neverRender = true;
  _this.mesh.shader.transparent = true;
  _this.mesh.renderOrder = 99999;
  _this.mesh.onBeforeRender = render;
  this.onDestroy = function () {
    _this.group._parent.remove(_this.mesh);
  };
});
Class(function FragCompositor() {
  Inherit(this, Component);
  const _this = this;
  this._initCompositor = function (obj) {
    _this.shader = _this.initClass(Shader, obj.shader, _this.parent[obj.uniforms.slice(1)]);
    _this.basicShader = _this.initClass(Shader, obj.basicShader || "ScreenQuad", _this.parent[obj.uniforms.slice(1)]);
    _this.compositor = _this.initClass(FXSceneCompositor, _this.shader, {
      basicShader: _this.basicShader
    });
    if (RenderManager.type == RenderManager.NORMAL) {
      (obj.scene || World.SCENE).add(_this.compositor.mesh);
    }
  };
});
Class(function BlitPass(_forceNuke) {
  Inherit(this, NukePass);
  this.uniforms = {};
  this.init("BlitPass");
  if (!_forceNuke) {
    this.blitFramebuffer = true;
  }
});
Class(function Nuke(_stage, _params) {
  Inherit(this, Component);
  var _width;
  var _height;
  var _nukeMesh;
  var _this = this;
  var _finalTexture = {
    texture: Utils3D.getEmptyTexture()
  };
  if (!_params.renderer) {
    console.error("Nuke :: Must define renderer");
  }
  _this.stage = _stage;
  _this.renderer = _params.renderer;
  _this.camera = _params.camera;
  _this.scene = _params.scene;
  _this.rtt = _params.rtt;
  _this.enabled = _params.enabled != 0;
  _this.passes = _params.passes || [];
  _this.format = _params.format || Texture.RGBFormat;
  _this.useDrawBuffers = !Utils.query("noDrawBuffers") && !Nuke.NO_DRAWBUFFERS && (_params.useDrawBuffers !== undefined ? _params.useDrawBuffers : Renderer.type == Renderer.WEBGL2 || !!window.Metal);
  var _rttPing;
  var _rttPong;
  var _rttBuffer;
  var _dpr = _params.dpr || 1;
  var _drawBuffers = [];
  var _enabledPasses = [];
  var _multisample = _params.multisample || false;
  var _samplesAmount = _params.samplesAmount || 4;
  function resizeHandler() {
    var width = _this.stage.width * _dpr;
    var height = _this.stage.height * _dpr;
    _rttPing.setSize(width, height);
    _rttPong.setSize(width, height);
    _rttBuffer.setSize(width, height);
    Nuke.renameRT(_width, _height, width, height, false, 1, _this.format, false, _samplesAmount);
    Nuke.renameRT(_width, _height, width, height, false, 2, _this.format, false, _samplesAmount);
    Nuke.renameRT(_width, _height, width, height, _this.useDrawBuffers, -1, _this.format, _multisample, _samplesAmount);
    _width = width;
    _height = height;
  }
  _this.scene.nuke = _this;
  (function initDefaultPass() {
    if (Nuke.defaultPass) {
      return;
    }
    let upload = (Nuke.defaultPass = new BlitPass()).upload;
    Nuke.defaultPass.upload = function () {
      upload.apply(this, arguments);
      Nuke.defaultPass.uploaded = true;
    };
  })();
  (function initNuke() {
    let width = _this.stage.width * _dpr;
    let height = _this.stage.height * _dpr;
    _rttPing = Nuke.getRT(width, height, false, 1, _this.format, false, _samplesAmount);
    _rttPong = Nuke.getRT(width, height, false, 2, _this.format, false, _samplesAmount);
    _rttBuffer = Nuke.getRT(width, height, _this.useDrawBuffers, -1, _this.format, _multisample, _samplesAmount);
    (_nukeMesh = new Mesh(World.QUAD, null)).frustumCulled = false;
    _nukeMesh.noMatrices = true;
    _nukeMesh.transient = true;
    _width = width;
    _height = height;
    if (_params.vrRT) {
      _this.vrRT = true;
      _rttBuffer.vrRT = true;
    }
  })();
  (function addListeners() {
    _this.events.sub(Events.RESIZE, resizeHandler);
  })();
  _this.forceResize = resizeHandler;
  _this.onBeforeShaderCompile = function (obj) {
    if (!obj) {
      return;
    }
    let shader = obj.shader;
    if (!shader || !shader.fragmentShader || !_this.useDrawBuffers || !_drawBuffers.length) {
      return;
    }
    if (shader.fragmentShader.includes("layout(location")) {
      return;
    }
    const WEBGL2 = Renderer.type == Renderer.WEBGL2;
    let matched = false;
    _drawBuffers.forEach((target, i) => {
      let name = target.fxLayer.getName();
      let keyExpr = WEBGL2 ? new RegExp(`\\b${name}\\s*=`) : new RegExp(`\\bgl_FragData\\[${i + 1}\\]\\s*=`);
      let defaultOutput = target.fxLayer.defaultOutputColor || "vec4(0.0)";
      if (defaultOutput === "Color") {
        defaultOutput = "tmpFragColor";
      }
      if (!keyExpr.test(shader.fragmentShader) && _this.useDrawBuffers) {
        let fs = shader.fragmentShader;
        if (!fs.includes(`#drawbuffer ${name} gl_FragColor`)) {
          let idx = fs.lastIndexOf("}");
          fs = `${fs.slice(0, idx)}#drawbuffer ${name} gl_FragColor = ${defaultOutput};\n${fs.slice(idx)}`;
          shader.fragmentShader = fs;
        }
        target.fxLayer.add(obj);
        matched = true;
      }
    });
    if (!(WEBGL2 ? /\bColor\s*=/ : /\bgl_FragData\[0\]\s*=/).test(shader.fragmentShader)) {
      let fs = shader.fragmentShader;
      if (!fs.includes("layout(location=0) out vec4 reflectionsData")) {
        if (!WEBGL2) {
          fs = "#extension GL_EXT_draw_buffers : require\n" + fs;
        }
        fs = fs.split("void main() {");
        fs = fs[0] + "void main() {\nvec4 tmpFragColor;\n" + fs[1];
        fs = fs.replace(/gl_FragColor/g, "tmpFragColor");
        let idx = fs.lastIndexOf("}");
        fs = matched ? WEBGL2 ? fs.slice(0, idx) + "Color = tmpFragColor;\n" + fs.slice(idx) : fs.slice(0, idx) + "gl_FragData[0] = tmpFragColor;\n" + fs.slice(idx) : fs.slice(0, idx) + "#drawbuffer Color gl_FragColor = tmpFragColor;\n" + fs.slice(idx);
      }
      shader.fragmentShader = fs;
    }
    shader.onBeforePrecompilePromise.resolve();
  };
  _this.add = function (pass, index) {
    if (typeof index != "number") {
      _this.passes.push(pass);
    } else {
      _this.passes.splice(index, 0, pass);
    }
  };
  _this.remove = function (pass) {
    if (typeof pass == "number") {
      _this.passes.splice(pass);
    } else {
      _this.passes.remove(pass);
    }
  };
  _this.render = function (directCallback) {
    if (_this.paused) {
      return;
    }
    RenderStats.update("Nuke");
    RenderManager.fire(_this);
    _this.events.fire(Nuke.RENDER, _this, true);
    if (_this.onBeforeRender) {
      _this.onBeforeRender();
    }
    let count = _this.passes.length;
    _enabledPasses.length = 0;
    for (let index = 0; index < count; index++) {
      let pass = _this.passes[index];
      if (!pass.disabled) {
        _enabledPasses.push(pass);
      }
    }
    if (_this.enabled && _enabledPasses.length === 0 && !_this.rtt && (_dpr !== Device.pixelRatio || _multisample) && Nuke.defaultPass) {
      _enabledPasses.push(Nuke.defaultPass);
    }
    if (!_this.enabled || !_enabledPasses.length) {
      let autoClear = _this.renderer.autoClear;
      if (_this.autoClear == 0) {
        _this.renderer.autoClear = false;
      }
      _this.renderer.render(_this.scene, _this.camera, _this.rtt, null, directCallback);
      if (_this.onBeforeProcess) {
        _this.onBeforeProcess();
      }
      _this.events.fire(Nuke.BEFORE_PASSES, _this, true);
      _this.events.fire(Nuke.BEFORE_POST_RENDER, _this, true);
      if (_this.postRender) {
        _this.postRender();
      }
      _this.events.fire(Nuke.POST_RENDER, _this, true);
      if (_this.autoClear == 0) {
        _this.renderer.autoClear = autoClear;
        _this.renderer.clearColor();
      }
      return;
    }
    RenderStats.update("NukePass", _enabledPasses.length);
    _this.hasRendered = true;
    if (_this.onBeforeProcess) {
      _this.onBeforeProcess();
    }
    let autoClear = _this.renderer.autoClear;
    if (_this.autoClear == 0) {
      _this.renderer.autoClear = false;
    }
    if (_this.parent.scissor) {
      _rttBuffer.scissor = _this.parent.scissor;
    }
    if (!_this.preventNewRender) {
      _this.renderer.render(_this.scene, _this.camera, _rttBuffer);
    }
    if (_this.autoClear == 0) {
      _this.renderer.autoClear = autoClear;
    }
    if (_this.onBeforePasses) {
      _this.onBeforePasses(_rttBuffer);
    }
    let pingPong = true;
    let skipMultisample = _this.rtt && _this.rtt.multisample;
    if (skipMultisample) {
      _this.rtt.multisample = false;
    }
    count = _enabledPasses.length;
    _this.events.fire(Nuke.BEFORE_PASSES, _this, true);
    for (var index = 0; index < count; index++) {
      let shader = _enabledPasses[index].pass;
      let inTexture = index === 0 ? _rttBuffer.texture : pingPong ? _rttPing.texture : _rttPong.texture;
      let outTexture = pingPong ? _rttPong : _rttPing;
      if (index === count - 1) {
        outTexture = _this.rtt;
      }
      _nukeMesh.shader = shader;
      _nukeMesh.shader.depthTest = false;
      _nukeMesh.shader.depthWrite = false;
      _nukeMesh.shader.uniforms.tDiffuse.value = inTexture;
      if (_this.parent.scissor) {
        outTexture.scissor = _this.parent.scissor;
      }
      _this.renderer.renderSingle(_nukeMesh, _this.camera || World.CAMERA, outTexture, index === count - 1 ? directCallback : null);
      _enabledPasses[index]?.onRenderCallBack?.();
      pingPong = !pingPong;
      if (outTexture) {
        _finalTexture.texture = outTexture.texture;
      }
    }
    if (skipMultisample) {
      _this.rtt.multisample = true;
    }
    _this.events.fire(Nuke.BEFORE_POST_RENDER, _this, true);
    if (_this.postRender) {
      _this.postRender();
    }
    _this.events.fire(Nuke.POST_RENDER, _this, true);
    if (_this.autoClear == 0) {
      _this.renderer.clearColor(_rttBuffer);
    }
  };
  _this.setSize = function (width, height) {
    if (width != _width || height != _height) {
      _width = width;
      _height = height;
      resizeHandler();
      _this.events.unsub(Events.RESIZE, resizeHandler);
    }
  };
  _this.attachDrawBuffer = function (texture) {
    if (_this.hasRendered) {
      console.warn("Attempt to attach draw buffer after first render! Create FXLayer instance before first render.");
    }
    _drawBuffers.push(texture);
    if (_rttBuffer && _rttBuffer.attachments) {
      _rttBuffer.attachments = [_this.rtt && _this.rtt.attachments ? _this.rtt.attachments[0] : _rttBuffer.attachments[0]];
      for (let index = 0; index < _drawBuffers.length; index++) {
        _rttBuffer.attachments.push(_drawBuffers[index]);
        if (_this.rtt && _this.rtt.attachments) {
          _this.rtt.attachments.push(_drawBuffers[index]);
        }
      }
    }
    return _drawBuffers.length;
  };
  _this.upload = function () {
    if (_this.passes.length && _this.enabled) {
      _rttPing.upload();
      _rttPong.upload();
      _rttBuffer.upload();
    }
    if (_rttBuffer.depth) {
      _rttBuffer.depth.upload();
    }
    if (_this.rtt) {
      _this.rtt.upload();
    }
  };
  _this.set("dpr", function (v) {
    _dpr = v;
    resizeHandler();
  });
  _this.get("dpr", function () {
    return _dpr;
  });
  _this.get("output", function () {
    if (_nukeMesh.shader && _nukeMesh.shader.uniforms) {
      return _nukeMesh.shader.uniforms.tDiffuse.value;
    } else {
      return null;
    }
  });
  _this.get("finalTexture", _ => _finalTexture);
  _this.get("rttBuffer", function () {
    return _rttBuffer;
  });
  this.set("rttBuffer", function (v) {
    _rttBuffer = v;
  });
  _this.get("prevFrameRT", function () {
    if (_rttBuffer && _rttBuffer.texture) {
      return _rttBuffer.texture;
    } else {
      return null;
    }
  });
  _this.get("nukeScene", function () {
    return _nukeScene;
  });
  _this.get("ping", function () {
    return _rttPing;
  });
  _this.get("pong", function () {
    return _rttPong;
  });
  _this.get("attachments", function () {
    if (_rttBuffer.attachments) {
      return _rttBuffer.attachments.length;
    } else {
      return 0;
    }
  });
  _this.disable = function () {
    _this.enabled = false;
    _this.passes.forEach(pass => {
      pass.enabled = false;
    });
  };
  this.onDestroy = function () {
    _rttBuffer.destroy();
  };
  this.clearMemory = function () {
    _rttBuffer.destroy();
    _rttPing.destroy();
    _rttPong.destroy();
  };
}, function () {
  Nuke.RENDER = "nuke_render";
  Nuke.BEFORE_PASSES = "nuke_before_passes";
  Nuke.BEFORE_POST_RENDER = "nuke_before_post_render";
  Nuke.POST_RENDER = "nuke_post_render";
  var _rts = {};
  Nuke.getRT = function (width, height, multi, index, format, multisample, samplesAmount) {
    let rt;
    let exists = _rts[`${width}_${height}_${multi}_${index}_${format}_${multisample}_${samplesAmount}`];
    return exists || (rt = multi ? Utils3D.createMultiRT(width, height, undefined, format, multisample, samplesAmount) : Utils3D.createRT(width, height, undefined, format, multisample, samplesAmount), Nuke.recyclePingPong && !multi && (_rts[`${width}_${height}_${multi}_${index}_${format}_${multisample}_${samplesAmount}`] = rt), rt);
  };
  Nuke.renameRT = function (prevWidth, prevHeight, width, height, multi, index, format, multisample, samplesAmount) {
    _rts[`${width}_${height}_${multi}_${index}_${format}_${multisample}_${samplesAmount}`] = _rts[`${prevWidth}_${prevHeight}_${multi}_${index}_${format}_${multisample}_${samplesAmount}`];
  };
});
Class(function NukePass(_fs, _uniforms, _pass) {
  Inherit(this, Component);
  var _this = this;
  if (typeof _fs == "object") {
    let shader = _fs.shader;
    _uniforms = _fs.uniforms;
    _fs = shader;
  }
  this.UILPrefix = typeof _fs == "string" ? _fs : Utils.getConstructorName(_fs);
  this.init = function (fs, vs) {
    if (_this.pass) {
      return;
    }
    _this = this;
    if (!fs) {
      this.constructor.toString().match(/function ([^\(]+)/)[1];
    }
    if (Array.isArray(fs)) {
      fs.join("");
    }
    _this.uniforms = _uniforms || _this.uniforms || {};
    _this.uniforms.tDiffuse = {
      type: "t",
      value: null,
      ignoreUIL: true
    };
    if (_this.uniforms.unique) {
      _this.UILPrefix += "_" + _this.uniforms.unique + "_";
    }
    if (window.UILStorage) {
      for (let key in _this.uniforms) {
        if (key !== "unique") {
          _this.uniforms[key] = UILStorage.parse(_this.UILPrefix + key, _this.uniforms[key].value) || _this.uniforms[key];
        }
      }
    }
    _this.pass = _this.initClass(Shader, vs || "NukePass", fs, Utils.mergeObject(_this.uniforms, {
      precision: "high"
    }), (code, type) => type == "fs" ? function prefix(code) {
      if (!code) {
        throw `No shader ${_fs} found`;
      }
      let pre = "";
      if (!code.includes("uniform sampler2D tDiffuse")) {
        pre += "uniform sampler2D tDiffuse;\n";
        pre += "varying vec2 vUv;\n";
      }
      return pre + code;
    }(code) : code);
    _this.uniforms = _this.pass.uniforms;
  };
  this.set = function (key, value) {
    TweenManager.clearTween(_this.uniforms[key]);
    _this.uniforms[key].value = value;
  };
  this.get = function (key) {
    if (_this.uniforms[key] === undefined) {
      return null;
    } else {
      return _this.uniforms[key].value;
    }
  };
  this.tween = function (key, value, time, ease, delay, callback, update) {
    return tween(_this.uniforms[key], {
      value: value
    }, time, ease, delay, callback, update);
  };
  this.clone = function () {
    if (!_this.pass) {
      _this.init(_fs);
    }
    return new NukePass(null, null, _this.pass.clone());
  };
  this.upload = function () {
    _this.pass.upload();
  };
  this.addUniforms = function (obj) {
    for (let key in obj) {
      _this.uniforms[key] = obj[key];
    }
  };
  if (typeof _fs == "string") {
    _this.init(_fs);
  } else if (_pass) {
    _this.pass = _pass;
    _this.uniforms = _pass.uniforms;
  }
});
Class(function Raycaster(_camera) {
  Inherit(this, Component);
  const _this = this;
  let _mouse = new Vector3();
  let _raycaster = new RayManager();
  function ascSort(a, b) {
    return a.distance - b.distance;
  }
  function intersectObject(object, raycaster, intersects, recursive) {
    let obj = object;
    while (obj && _this.testVisibility) {
      if (obj.visible === false && !obj.forceRayVisible && obj.testVisibility !== false) {
        return;
      }
      obj = obj.parent;
    }
    if (object.raycast && (object.raycast(raycaster, intersects), recursive === true)) {
      let children = object.children;
      for (let index = 0, l = children.length; index < l; index++) {
        intersectObject(children[index], raycaster, intersects, true);
      }
    }
  }
  function intersect(objects) {
    if (!Array.isArray(objects)) {
      objects = [objects];
    }
    let intersects = [];
    objects.forEach(object => {
      intersectObject(object, _raycaster, intersects, false);
    });
    intersects.sort(ascSort);
    return intersects;
  }
  this.testVisibility = true;
  this.set("camera", function (camera) {
    _camera = camera;
  });
  this.set("pointsThreshold", function (value) {
    _raycaster.params.Points.threshold = value;
  });
  this.get("ray", () => _raycaster.ray);
  this.checkHit = function (objects, mouse, rect = Stage) {
    mouse = mouse || Mouse;
    _mouse.x = mouse.x / rect.width * 2 - 1;
    _mouse.y = -mouse.y / rect.height * 2 + 1;
    _raycaster.setFromCamera(_mouse, _camera);
    return intersect(objects);
  };
  this.checkFromValues = function (objects, origin, direction) {
    _raycaster.set(origin, direction, 0, Number.POSITIVE_INFINITY);
    return intersect(objects);
  };
}, _ => {
  var _ray;
  var _map = new WeakMap();
  Raycaster.checkHit = function (objects, mouse) {
    _ray ||= new Raycaster(World.CAMERA);
    return _ray.checkHit(objects, mouse);
  };
  Raycaster.checkFromValues = function (objects, origin, direction) {
    _ray ||= new Raycaster(World.CAMERA);
    return _ray.checkFromValues(objects, origin, direction);
  };
  Raycaster.find = function (camera) {
    if (!_map.has(camera)) {
      let ray = new Raycaster(camera);
      _map.set(camera, ray);
    }
    return _map.get(camera);
  };
});
Class(function ScreenProjection(_camera) {
  Inherit(this, Component);
  var _v3 = new Vector3();
  var _v32 = new Vector3();
  var _value = new Vector3();
  _camera = _camera.camera || _camera;
  this.set("camera", function (v) {
    _camera = v.camera || v;
  });
  this.get("camera", _ => _camera);
  this.unproject = function (mouse, rect = Stage, distance = 1) {
    if (typeof rect == "number") {
      distance = rect;
      rect = Stage;
    }
    _v3.set(mouse.x / rect.width * 2 - 1, -mouse.y / rect.height * 2 + 1, 0.5);
    _v3.unproject(_camera);
    let pos = _camera.getWorldPosition();
    _v3.sub(pos).normalize().multiplyScalar(distance);
    _value.copy(pos).add(_v3);
    return _value;
  };
  this.project = function (pos, screen) {
    screen = screen || Stage;
    if (pos instanceof Base3D) {
      pos.updateMatrixWorld();
      _v32.set(0, 0, 0).setFromMatrixPosition(pos.matrixWorld);
    } else {
      _v32.copy(pos);
    }
    _v32.project(_camera);
    _v32.x = (_v32.x + 1) / 2 * screen.width;
    _v32.y = -(_v32.y - 1) / 2 * screen.height;
    return _v32;
  };
}, _ => {
  var _screen;
  var _map = new WeakMap();
  ScreenProjection.unproject = function (mouse, distance) {
    _screen ||= new ScreenProjection(World.CAMERA);
    return _screen.unproject(mouse, distance);
  };
  ScreenProjection.project = function (pos, screen) {
    _screen ||= new ScreenProjection(World.CAMERA);
    return _screen.project(pos, screen);
  };
  ScreenProjection.find = function (camera) {
    if (!_map.has(camera)) {
      let projection = new ScreenProjection(camera);
      _map.set(camera, projection);
    }
    return _map.get(camera);
  };
});
Class(function Object3D() {
  Inherit(this, Component);
  var _this = this;
  var _visible = true;
  this.__element = true;
  this.group = new Group();
  this.group.classRef = this;
  this.add = function (child) {
    this.group.add(child.group || child);
  };
  this.remove = function (child) {
    if (child) {
      this.group.remove(child.group || child);
    }
  };
  this.onDestroy = function () {
    this.group.deleted = true;
    this.group.classRef = null;
    if (this.group && this.group._parent) {
      this.group._parent.remove(this.group);
    }
  };
  this.set("visible", v => _this.group.visible = _visible = v);
  this.get("visible", _ => _visible);
});
Class(function OrbitTargetHelper() {
  Inherit(this, Object3D);
  const _this = this;
  var _velocity = new function VelocityTracker(_vector) {
    var Vector = typeof _vector.z == "number" ? Vector3 : Vector2;
    var _velocity = new Vector();
    var _last = new Vector();
    this.value = _velocity;
    this.update = function loop(time, delta) {
      _velocity.subVectors(_vector, _last).divideScalar((delta || Render.DELTA) / (1000 / 60));
      _last.copy(_vector);
    };
  }(_this.group.position);
  function set() {
    _this.flag("needsReset", false);
    Playground.instance().orbitControls.target.copy(_this.group.position);
    _this.events.unsub(Mouse.input, Interaction.END, set);
  }
  (async function () {
    if (Global.PLAYGROUND) {
      await defer();
      Playground.instance().orbitControls.target.copy(_this.group.position);
      _this.startRender(_ => {
        _velocity.update();
        if (_velocity.value.length() > 0) {
          _this.flag("needsReset", true);
          _this.events.sub(Mouse.input, Interaction.END, set);
        }
      });
    }
  })();
});
Class(function Utils3D() {
  const _this = this;
  var _emptyTexture;
  var _q;
  var _v3;
  var _v3b;
  var _v3c;
  var _m4;
  var _v4;
  var _supportsKtx1;
  var _textures = {};
  var _restorable = {};
  var _dominantColors = {};
  function getTexture(key, params, loadTexture) {
    if (!Device.graphics.webgl && !window.AURA) {
      let texture = params.isTexture3D ? new Texture3D() : new Texture();
      texture.promise = Promise.resolve();
      texture.dimensions = params.isTexture3D ? {
        width: 0,
        height: 0,
        depth: 0
      } : {
        width: 0,
        height: 0
      };
      return texture;
    }
    let restorable = _restorable[key];
    if (restorable) {
      restorable = restorable.deref();
      delete _restorable[key];
    }
    if (restorable) {
      restorable.restore();
    } else if (_textures[key]) {
      _textures[key].exists++;
    } else {
      let texture = params.isTexture3D ? new Texture3D() : new Texture();
      if (params.isCubeLUT) {
        texture.isCubeLUT = true;
      }
      texture.exists = 1;
      texture.loaded = false;
      texture.promise = Promise.create();
      texture._destroy = texture.destroy;
      texture.destroy = function (force) {
        if (!!force || !texture.forcePersist && !(--texture.exists > 0)) {
          if (texture.exists || texture._image || texture._gl || _textures[key]) {
            delete _textures[key];
            delete _dominantColors[key];
            RenderCount.remove(`tex_${texture?.dimensions?.width}_${texture?.dimensions?.height}`);
            RenderCount.remove("tex_" + (texture.compressed ? "compressed" : "uncompressed"));
            _restorable[key] = new WeakRef(this);
            this._destroy();
          }
        }
      };
      _textures[key] = texture;
      if (params.premultiplyAlpha === false) {
        texture.premultiplyAlpha = false;
      }
      if (_this.onTextureCreated) {
        _this.onTextureCreated(texture);
      }
      let doLoadTexture = async () => {
        try {
          await loadTexture(texture);
          texture.loaded = true;
          texture.needsReupload = true;
          RenderCount.add(`tex_${texture.dimensions.width}_${texture.dimensions.height}`);
          RenderCount.add("tex_" + (texture.compressed ? "compressed" : "uncompressed"));
          if (texture.onload) {
            texture.onload();
            texture.onload = null;
          }
          texture.promise.resolve();
        } catch (error) {
          texture.promise.reject(error);
        }
      };
      doLoadTexture(texture);
      texture.restore = function () {
        delete _restorable[key];
        texture.exists++;
        if (!_textures[key]) {
          texture.promise = Promise.create();
          texture.loaded = texture.needsReupload = false;
          _textures[key] = texture;
          if (texture.dominantColors && !_dominantColors[key]) {
            _dominantColors[key] = texture.dominantColors;
          }
          doLoadTexture(texture);
        }
      };
    }
    return _textures[key];
  }
  function loadTextureSource(texture, path, params) {
    let promise = Promise.create();
    ImageDecoder.decode(path, params).then(imgBmp => {
      imgBmp.crossOrigin = "anonymous";
      texture.dimensions = {
        width: imgBmp.width,
        height: imgBmp.height
      };
      texture.loaded = true;
      texture.needsReupload = true;
      if (texture.compressed && !imgBmp.compressedData) {
        texture.compressed = false;
      }
      if (World.RENDERER.type !== Renderer.WEBGL2 && !Math.isPowerOf2(imgBmp.width, imgBmp.height)) {
        texture.minFilter = Texture.LINEAR;
        texture.generateMipmaps = false;
      }
      promise.resolve(imgBmp);
    }).catch(error => {
      promise.reject(error);
    });
    return promise;
  }
  function parseTexturePath(path) {
    if (path.includes("://")) {
      let guard = path.split("://");
      guard[1] = guard[1].replace(/\/\//g, "/");
      path = guard.join("://");
    } else {
      path = path.replace(/\/\//g, "/");
    }
    let compressed;
    let compressedIdentifier;
    let cacheBust;
    ({
      compressed: compressed,
      compressedIdentifier: compressedIdentifier,
      path: path
    } = parseCompressed(path));
    if (window.URLSearchParams) {
      if (path.includes("?")) {
        let [withoutQuery, query] = path.split("?");
        let params = new URLSearchParams(query);
        for (const [key, value] of params.entries()) {
          let check = key;
          if (key.includes("-compressedKtx")) {
            check = key.substring(0, key.indexOf("-compressedKtx"));
          }
          if (Number.isInteger(Number(check)) && Number(check) > 0 && value === "") {
            params.delete(key);
            if (check !== key && compressed) {
              withoutQuery += compressedIdentifier;
            }
            cacheBust = true;
          }
        }
        if (cacheBust) {
          path = withoutQuery;
          query = params.toString();
          if (query) {
            path += "?" + query;
          }
        }
      }
    } else if (path.includes("?")) {
      cacheBust = true;
      path = path.split("?")[0];
    }
    if (!Hydra.LOCAL) {
      cacheBust = false;
    }
    let imgPath = path;
    if (cacheBust) {
      imgPath += (imgPath.includes("?") ? "&" : "?") + Date.now();
    }
    if (compressed && !imgPath.includes("compressed")) {
      imgPath += compressedIdentifier;
    }
    return {
      plainPath: path,
      imgPath: imgPath,
      compressed: compressed
    };
  }
  function parseCompressed(path) {
    let compressedIdentifier = /-compressedKtx2?/.exec(path)?.[0];
    let compressed = false;
    if (compressedIdentifier) {
      if (!Utils.query("noKtx")) {
        if (compressedIdentifier.endsWith("2")) {
          if (typeof Ktx2Transcoder != "undefined") {
            compressed = "ktx2";
          }
        } else {
          compressed = "ktx1";
        }
      }
      path = path.replace(compressedIdentifier, "");
    }
    let requiresKtx = false;
    if (/\.ktx2(?:\?|#|$)/.test(path)) {
      compressed = "ktx2";
      compressedIdentifier = "";
      requiresKtx = true;
    }
    return {
      compressed: compressed,
      compressedIdentifier: compressedIdentifier,
      path: path,
      requiresKtx: requiresKtx
    };
  }
  function splitCubemapPath(url) {
    let path = url.replace(/-compressedKtx2?/, "").split(/[#?]/)[0];
    let match = /(\d+)(?!.*\d+)/.exec(path);
    if (!match) {
      throw new Error("Cubemap texture path must include a numeric pattern");
    }
    let prefix = url.substring(0, match.index);
    let pattern = match[1];
    return {
      prefix: prefix,
      pattern: pattern,
      suffix: url.substring(match.index + pattern.length),
      start: +pattern
    };
  }
  function getCubemapFacePaths(pathinfo) {
    let padChar;
    let {
      prefix: prefix,
      pattern: pattern,
      suffix: suffix,
      start: start
    } = pathinfo;
    if (pattern.length > String(start).length) {
      padChar = pattern.charAt(0);
    }
    return Array.from(Array(6).keys(), index => {
      let n = String(start + index);
      if (padChar) {
        n = n.padStart(pattern.length, padChar);
      }
      return `${prefix}${n}${suffix}`;
    });
  }
  async function doFindDominantColors(texOrImageOrPath, numColors) {
    let image;
    if (texOrImageOrPath.isTexture) {
      if (texOrImageOrPath.image) {
        if (texOrImageOrPath.image.compressedData && texOrImageOrPath.image.compressedData.length === 0) {
          let {
            path: path,
            ...params
          } = texOrImageOrPath.decodeParams;
          params.hintUsingPixelData = true;
          image = await ImageDecoder.decode(path, params);
        }
      } else {
        image = texOrImageOrPath.src;
      }
    }
    image = image || texOrImageOrPath.image || texOrImageOrPath;
    if (typeof image == "string") {
      image = await Assets.decodeImage(image);
    }
    return ImageDecoder.parseColors(image, numColors);
  }
  window.Vec2 = window.Vector2;
  window.Vec3 = window.Vector3;
  this.localDebug = window.Hydra && Hydra.LOCAL;
  (async function () {
    await Hydra.ready();
    let threads = Thread.shared(true);
    for (let index = 0; index < threads.array.length; index++) {
      _this.loadEngineOnThread(threads.array[index]);
    }
  })();
  this.decompose = function (local, world) {
    local.decomposeCache ||= {
      position: new Vector3(),
      quaternion: new Quaternion(),
      scale: new Vector3()
    };
    if (local.decomposeDirty) {
      local.matrixWorld.decompose(local.decomposeCache.position, local.decomposeCache.quaternion, local.decomposeCache.scale);
      local.decomposeDirty = false;
    }
    world.position.copy(local.decomposeCache.position);
    world.quaternion.copy(local.decomposeCache.quaternion);
    world.scale.copy(local.decomposeCache.scale);
  };
  this.createDebug = function (size = 1, color) {
    return new Mesh(new IcosahedronGeometry(size, 1), _this.getTestShader(color));
  };
  this.getTestShader = function (color) {
    if (color) {
      return new Shader("ColorMaterial", {
        color: {
          value: color instanceof Color ? color : new Color(color)
        },
        alpha: {
          value: 1
        }
      });
    } else {
      return new Shader("TestMaterial");
    }
  };
  this.createMultiRT = function (width, height, type, format, multisample = false, samplesAmount = 4) {
    let rt = new MultiRenderTarget(width, height, {
      minFilter: Texture.LINEAR,
      magFilter: Texture.LINEAR,
      format: format || Texture.RGBFormat,
      type: type,
      multisample: multisample,
      samplesAmount: samplesAmount
    });
    rt.texture.generateMipmaps = false;
    return rt;
  };
  this.createRT = function (width, height, type, format, multisample = false, samplesAmount = 4) {
    let rt = new RenderTarget(width, height, {
      minFilter: Texture.LINEAR,
      magFilter: Texture.LINEAR,
      format: format || Texture.RGBFormat,
      type: type,
      multisample: multisample,
      samplesAmount: samplesAmount
    });
    rt.texture.generateMipmaps = false;
    return rt;
  };
  this.getFloatType = function () {
    if (Device.system.os == "android") {
      return Texture.FLOAT;
    } else {
      return Texture.HALF_FLOAT;
    }
  };
  this.findNuke = function (obj) {
    if (!obj) {
      return;
    }
    let p = obj.parent;
    while (p) {
      if (p.nuke) {
        return p.nuke;
      }
      p = p.parent;
    }
    for (p = obj.parent; p;) {
      if (p.nuke) {
        return p.nuke;
      }
      p = p.group ? p.group._parent : p.parent || p._parent;
    }
    for (p = obj._parent; p;) {
      if (p.nuke) {
        return p.nuke;
      }
      p = p._parent;
    }
    return World.NUKE;
  };
  this.getTexture = function (path, params = {}) {
    let {
      imgPath: imgPath,
      plainPath: plainPath,
      compressed: compressed
    } = parseTexturePath(path);
    let texture = getTexture(plainPath, params, async texture => {
      texture.compressed = compressed;
      texture.format = plainPath.match(/\.jpe?g/) ? Texture.RGBFormat : Texture.RGBAFormat;
      texture.src = plainPath;
      texture.decodeParams = {
        path: imgPath,
        ...params
      };
      let imgBmp = await loadTextureSource(texture, imgPath, params);
      texture.image = imgBmp;
      if (imgBmp.sizes && imgBmp.sizes.length === 1) {
        texture.minFilter = Texture.LINEAR;
      }
      texture.onUpdate = function () {
        if (!params.preserveData && imgBmp.close) {
          imgBmp.close();
          texture.image = null;
        }
        texture.onUpdate = null;
      };
    });
    texture.promise.then(_ => {
      if (params.findDominantColors && (params.findDominantColors, false) === "number") {
        params.findDominantColors = 4;
      }
      if (params.findDominantColors) {
        _this.findDominantColors(texture, params.findDominantColors);
      }
    }, () => {});
    return texture;
  };
  this.getCubeLUT = function (path, params) {
    let {
      imgPath: imgPath,
      plainPath: plainPath
    } = parseTexturePath(path);
    params = {
      ...params,
      isTexture3D: true,
      isCubeLUT: true
    };
    return getTexture(plainPath, params, async texture => {
      let {
        imgBmp: imgBmp,
        cubesize: cubesize
      } = await function loadCubeLUTSource(path, params) {
        let promise = Promise.create();
        let {
          compressed: compressed,
          compressedIdentifier: compressedIdentifier,
          newpath: newpath,
          requiresKtx: requiresKtx
        } = parseCompressed(path);
        if (compressed) {
          ImageDecoder.decode(path, params).then(result => {
            promise.resolve({
              imgBmp: result.compressedData[0],
              cubesize: result.width
            });
          }).catch(error => {
            promise.reject(error);
          });
        } else {
          ImageDecoder.decodeCubeLUT(path, params).then(result => {
            promise.resolve({
              imgBmp: result.imgBmp,
              cubesize: result.cubesize
            });
          });
        }
        return promise;
      }(imgPath, params);
      texture.format = Texture.RGBAFormat;
      texture.image = imgBmp;
      texture.src = plainPath;
      texture.minFilter = texture.magFilter = Texture.LINEAR;
      texture.type = Texture.UNSIGNED_BYTE;
      texture.width = texture.height = texture.depth = cubesize;
      texture.dimensions = {
        width: cubesize,
        height: cubesize,
        depth: cubesize
      };
      texture.generateMipmaps = false;
      texture.onUpdate = function () {
        if (!params.preserveData && imgBmp.close) {
          imgBmp.close();
          texture.image = null;
        }
        texture.onUpdate = null;
      };
    });
  };
  this.getCubeTexture = function (paths, params = {}) {
    let parsed = (paths = function getCubePaths(url) {
      if (Array.isArray(url)) {
        return url;
      }
      let {
        compressed: compressed,
        compressedIdentifier: compressedIdentifier,
        path: path,
        requiresKtx: requiresKtx
      } = parseCompressed(url);
      if (requiresKtx) {
        return [path];
      }
      if (compressed === "ktx1") {
        if (_supportsKtx1 === undefined) {
          _supportsKtx1 = !!Renderer.extensions.s3tc || !!Renderer.extensions.etc1 || !!Renderer.extensions.pvrtc || !!Renderer.extensions.astc;
        }
        if (!_supportsKtx1) {
          compressed = false;
        }
      }
      if (!compressed && compressedIdentifier) {
        url = url.replace(compressedIdentifier, "");
      }
      let info = splitCubemapPath(url);
      if (compressed) {
        return [`${info.prefix}${info.suffix}`];
      }
      return getCubemapFacePaths(info);
    }(paths)).map(parseTexturePath);
    return getTexture(`cube:${parsed.map(({
      plainPath: plainPath
    }) => plainPath).join("|")}`, params, async texture => {
      texture.cube = await Promise.all(parsed.map(({
        imgPath: imgPath,
        compressed: compressed
      }) => {
        texture.compressed = compressed;
        texture.format = imgPath.match(/\.jpe?g/) ? Texture.RGBFormat : Texture.RGBAFormat;
        return loadTextureSource(texture, imgPath, params);
      }));
      if (!texture.compressed && texture.cube.length === 1) {
        texture.cube = [...Array(6).keys()].map(_ => texture.cube[0]);
      }
      if (texture.compressed && texture.cube[0].sizes.length === 1) {
        texture.minFilter = Texture.LINEAR;
      }
      texture.onUpdate = function () {
        if (!params.preserveData) {
          texture.cube.forEach((imgBmp, i) => {
            if (imgBmp.close) {
              imgBmp.close();
              texture.cube[i] = null;
            }
          });
        }
        texture.onUpdate = null;
      };
    });
  };
  this.splitCubemapPath = splitCubemapPath;
  this.getCubemapFacePaths = getCubemapFacePaths;
  this.getLookupTexture = function (path) {
    let texture = _this.getTexture(path);
    texture.minFilter = texture.magFilter = Texture.NEAREST;
    texture.generateMipmaps = false;
    return texture;
  };
  this.clearTextureCache = function (path, force) {
    if (path) {
      let key = parseTexturePath(path).plainPath;
      let cached = _textures[key];
      if (cached) {
        cached.destroy(force);
        delete _textures[key];
        delete _restorable[key];
      } else if (_restorable[key]) {
        delete _restorable[key];
      }
      delete _dominantColors[key];
    } else {
      for (let key in _textures) {
        _textures[key].destroy(force);
      }
      _textures = {};
      _dominantColors = {};
    }
  };
  this.makeDataTexturePowerOf2 = function (texture, itemSize) {
    let [maxDimension, minDimension] = [texture.width, texture.height].sort();
    maxDimension = Math.ceilPowerOf2(maxDimension);
    const totalLength = maxDimension * maxDimension * itemSize;
    const remainder = [];
    let j;
    for (let index = 0; index < totalLength - texture.data.length; index++) {
      j = index % texture.data.length;
      remainder.push(texture.data[j]);
    }
    const totalData = new Float32Array(totalLength);
    totalData.set(texture.data);
    totalData.set(remainder, texture.data.length);
    texture.data = totalData;
    texture.width = texture.height = maxDimension;
    texture.powerOfTwoScale = minDimension / maxDimension;
  };
  this.loadCurve = function (obj) {
    if (typeof obj == "string") {
      (obj = Assets.JSON[obj]).curves = obj.curves[0];
    }
    let data = obj.curves;
    let points = [];
    for (let j = 0; j < data.length; j += 3) {
      points.push(new Vector3(data[j + 0], data[j + 1], data[j + 2]));
    }
    if (typeof CatmullRomCurve == "undefined") {
      throw "loadCurve requires curve3d module";
    }
    return new CatmullRomCurve(points);
  };
  this.getEmptyTexture = function () {
    _emptyTexture ||= new Texture();
    return _emptyTexture;
  };
  this.getRepeatTexture = function (src, scale) {
    let texture = _this.getTexture(src, scale);
    texture.promise.then(_ => {
      if (!Math.isPowerOf2(texture.dimensions.width, texture.dimensions.height)) {
        console.warn(`getRepeatTexture :: ${src} not power of two!`);
      }
    });
    texture.wrapS = texture.wrapT = Texture.REPEAT;
    return texture;
  };
  this.findTexturesByPath = function (path) {
    let array = [];
    for (let key in _textures) {
      if (key.includes(path)) {
        array.push(_textures[key]);
      }
    }
    return array;
  };
  this.getHeightFromCamera = function (camera, dist) {
    camera = camera.camera || camera;
    dist ||= camera.position.length();
    let fov = camera.fov;
    return dist * 2 * Math.tan(Math.radians(fov) * 0.5);
  };
  this.getWidthFromCamera = function (camera, dist) {
    camera = camera.camera || camera;
    return _this.getHeightFromCamera(camera, dist) * camera.aspect;
  };
  this.getPositionFromCameraSize = function (camera, size) {
    camera = camera.camera || camera;
    let fov = Math.radians(camera.fov);
    return Math.abs(size / Math.sin(fov / 2));
  };
  this.loadEngineOnThread = function (thread) {
    ["Base3D", "CameraBase3D", "Mesh", "OrthographicCamera", "PerspectiveCamera", "Geometry", "GeometryAttribute", "Points", "Scene", "BoxGeometry", "CylinderGeometry", "PlaneGeometry", "PolyhedronGeometry", "IcosahedronGeometry", "SphereGeometry", "Box2", "Box3", "Face3", "Color", "ColorLAB", "ColorHSL", "Cylindrical", "Euler", "Frustum", "Line3", "Matrix3", "Matrix4", "Plane", "Quaternion", "Ray", "Sphere", "Spherical", "Triangle", "Vector2", "Vector3", "Vector4", "RayManager", "Vector3D", "Group"].forEach(name => {
      thread.importES6Class(name);
    });
    thread.importCode(`Class(${zUtils3D.constructor.toString()}, 'static')`);
  };
  this.billboard = function (mesh, camera = World.CAMERA) {
    _q ||= new Quaternion();
    _q.copy(camera.quaternion);
    if (mesh.customRotation) {
      mesh.quaternion.multiply(mesh.customRotation);
    }
    if (mesh._parent) {
      _q.premultiply(mesh._parent.getWorldQuaternion().inverse());
    }
    mesh.quaternion.copy(_q);
  };
  this.billboardYAxis = function (mesh, camera = World.CAMERA) {
    _q ||= new Quaternion();
    _q.copy(camera.quaternion);
    let angle = Math.atan2(_q.y, _q.w) + Math.PI;
    angle = -angle;
    _q.set(0, Math.sin(angle), 0, Math.cos(angle));
    if (mesh.customRotation) {
      mesh.quaternion.multiply(mesh.customRotation);
    }
    if (mesh._parent) {
      _q.premultiply(mesh._parent.getWorldQuaternion().inverse());
    }
    mesh.quaternion.copy(_q);
  };
  this.positionInFrontOfCamera = function (object, distance, alpha = 1, camera = World.CAMERA) {
    _v3 ||= new Vector3();
    _v3b ||= new Vector3();
    _m4 ||= new Matrix4();
    _q ||= new Quaternion();
    let cameraPosition = _v3b;
    let cameraQuaternion = _q;
    camera.updateMatrixWorld();
    camera.matrixWorld.decompose(cameraPosition, cameraQuaternion, _v3);
    _v3.set(0, 0, -distance).applyQuaternion(cameraQuaternion).add(cameraPosition);
    _m4.lookAt(cameraPosition, _v3, object.up);
    _q.setFromRotationMatrix(_m4);
    object.position.lerp(_v3, alpha);
    object.quaternion.slerp(_q, alpha);
  };
  this.getSignedQuaternionAngleToPlane = function (quaternion, direction, planeNormal, axis) {
    _v3c ||= new Vector3();
    let vector = _v3c.copy(direction).applyQuaternion(quaternion);
    return _this.getSignedAngleToPlane(vector, planeNormal, axis);
  };
  this.getSignedAngleToPlane = function (vector, planeNormal, axis) {
    _v3 ||= new Vector3();
    _v3b ||= new Vector3();
    let projected = _v3.copy(vector).projectOnPlane(planeNormal).normalize();
    if (projected.length() === 0) {
      return Math.PI / 2;
    }
    if (axis) {
      vector = _v3b.copy(vector).projectOnPlane(axis).normalize();
    } else {
      axis = _v3b.crossVectors(projected, planeNormal);
    }
    let dot = vector.dot(projected);
    let det = axis.dot(projected.cross(vector));
    return Math.atan2(det, dot);
  };
  this.getQuad = function () {
    let geom = new Geometry();
    let position = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
    let uv = new Float32Array([0, 0, 2, 0, 0, 2]);
    geom.addAttribute("position", new GeometryAttribute(position, 3));
    geom.addAttribute("uv", new GeometryAttribute(uv, 2));
    return geom;
  };
  this.findParentCamera = function (group) {
    let parent = group.parent;
    while (parent) {
      if (parent.nuke) {
        return parent.nuke.camera;
      }
      parent = parent.parent;
    }
    return World.CAMERA;
  };
  this.cameraIntrinsicsToObject = function (camera, object) {
    object.fov = camera.fov;
    object.aspect = camera.aspect;
    object.near = camera.near;
    object.far = camera.far;
    if (!object.p) {
      object.p = [];
      object.q = [];
      object.projectionMatrix = [];
    }
    camera.getWorldPosition().toArray(object.p);
    camera.getWorldQuaternion().toArray(object.q);
    camera.projectionMatrix.toArray(object.projectionMatrix);
    object.width = Stage.width;
    object.height = Stage.height;
  };
  this.createFXLayer = function (name, nuke = World.NUKE, options) {
    let layer = new FXLayer(nuke, options);
    layer.name = name;
    return layer;
  };
  this.ensureAttributes = function (mesh) {
    const vs = Shaders.getShader(mesh.shader.vsName + ".vs");
    const attrib_regex = /attribute (\w+) (\w+);/g;
    const attribs = mesh.geometry.attributes;
    const firstCount = attribs[Object.keys(attribs)[0]].count;
    let attrib;
    while ((attrib = attrib_regex.exec(vs)) !== null) {
      const name = attrib[2];
      if (name && !attribs[name]) {
        const size = parseInt(attrib[1][attrib[1].length - 1]) || 1;
        mesh.geometry.addAttribute(name, new GeometryAttribute(new Float32Array(size * firstCount), size));
        mesh.geometry.needsUpdate = true;
      }
    }
  };
  this.findDominantColors = function (texOrImageOrPath, numColors = 4) {
    let path;
    path = typeof texOrImageOrPath == "string" ? texOrImageOrPath : texOrImageOrPath.src || texOrImageOrPath.path || texOrImageOrPath.image?.src || texOrImageOrPath.image?.path;
    if (!path) {
      throw new Error("Couldn’t find image asset path");
    }
    let {
      plainPath: plainPath
    } = parseTexturePath(path);
    let colors = _dominantColors[plainPath];
    if (colors) {
      if (colors.promise) {
        if (colors.numColors >= numColors) {
          return colors.promise;
        }
      } else if (colors.length >= numColors) {
        return colors;
      }
    }
    colors = {
      promise: doFindDominantColors(texOrImageOrPath, numColors),
      numColors: numColors
    };
    _dominantColors[plainPath] = colors;
    (async () => {
      try {
        let result = await colors.promise;
        if (_dominantColors[plainPath] === colors) {
          _dominantColors[plainPath] = result;
          if (texOrImageOrPath.isTexture) {
            texOrImageOrPath.dominantColors = result;
          }
          if (_textures[plainPath]) {
            _textures[plainPath].dominantColors = result;
          }
        }
      } catch (error) {
        if (_dominantColors[plainPath] === colors) {
          delete _dominantColors[plainPath];
        }
      }
    })();
    return colors.promise;
  };
  this.renderToTexture3D = function (texture, shader) {
    if (texture._renderTargets === undefined) {
      let depth = texture.depth / 4;
      texture._renderTargets = [];
      let offset = 0;
      for (let index = 0; index < depth; index++) {
        offset = index * 4;
        let renderTarget = new RenderTarget(texture.width, texture.height);
        renderTarget.texture = texture;
        renderTarget.indices = [offset, offset + 1, offset + 2, offset + 3];
        texture._renderTargets.push(renderTarget);
      }
      let mesh = new Mesh(World.QUAD, shader);
      texture._meshFor3D = mesh;
    }
    try {
      _v4 ||= new Vector4();
      texture._renderTargets.forEach(rt => {
        shader.set("indices", _v4.set(...rt.indices));
        World.RENDERER.renderSingle(texture._meshFor3D, World.CAMERA, rt);
      });
    } catch (error) {
      console.warn("the 3d texture can not be updated correctly, the shader requires the indices uniform to be declared");
    }
  };
  this.cloneTransform = function (object, target = new Base3D()) {
    if (!target || !target.position || !target.position.copy) {
      throw new Error("Target of cloneTransform must be a Base3D.");
    }
    let group = object.group || object;
    target.position.copy(group.position);
    target.scale.copy(group.scale);
    target.quaternion.copy(group.quaternion);
    return target;
  };
  this.cloneUniforms = function (object, target = {}) {
    let shader = object.shader || object;
    let uniforms = shader.uniforms || shader;
    if (uniforms && !uniforms.group) {
      let origin = {};
      for (let key in uniforms) {
        let value = uniforms[key].value;
        let ignoreUIL = uniforms[key].ignoreUIL || value === null;
        if (!ignoreUIL && value.clone) {
          value = value.clone();
        }
        origin[key] = {
          type: uniforms[key].type,
          value: value,
          ignoreUIL: ignoreUIL
        };
      }
      return Object.assign(target.shader || target, origin);
    }
  };
}, "static");
if (window.WebGLRenderingContext) {
  (function () {
    "use strict";

    var e = {};
    function r(r, t) {
      var i;
      e[r] = true;
      if (t !== undefined) {
        i = t;
        if (window.console && window.console.error) {
          window.console.error(i);
        }
      }
    }
    var t = function e(r) {
      var t = r.gl;
      this.ext = r;
      this.isAlive = true;
      this.hasBeenBound = false;
      this.elementArrayBuffer = null;
      this.attribs = new Array(r.maxVertexAttribs);
      for (var index = 0; index < this.attribs.length; index++) {
        var a = new e.VertexAttrib(t);
        this.attribs[index] = a;
      }
      this.maxAttrib = 0;
    };
    (t.VertexAttrib = function (event) {
      this.enabled = false;
      this.buffer = null;
      this.size = 4;
      this.type = event.FLOAT;
      this.normalized = false;
      this.stride = 16;
      this.offset = 0;
      this.cached = "";
      this.recache();
    }).prototype.recache = function () {
      this.cached = [this.size, this.type, this.normalized, this.stride, this.offset].join(":");
    };
    function i(r) {
      var t;
      var i;
      var a = this;
      this.gl = r;
      i = (t = r).getError;
      t.getError = function () {
        do {
          if ((r = i.apply(t)) != t.NO_ERROR) {
            e[r] = true;
          }
        } while (r != t.NO_ERROR);
        for (var r in e) {
          if (e[r]) {
            delete e[r];
            return parseInt(r);
          }
        }
        return t.NO_ERROR;
      };
      var n = this.original = {
        getParameter: r.getParameter,
        enableVertexAttribArray: r.enableVertexAttribArray,
        disableVertexAttribArray: r.disableVertexAttribArray,
        bindBuffer: r.bindBuffer,
        getVertexAttrib: r.getVertexAttrib,
        vertexAttribPointer: r.vertexAttribPointer
      };
      r.getParameter = function (event) {
        if (event == a.VERTEX_ARRAY_BINDING_OES) {
          if (a.currentVertexArrayObject == a.defaultVertexArrayObject) {
            return null;
          } else {
            return a.currentVertexArrayObject;
          }
        } else {
          return n.getParameter.apply(this, arguments);
        }
      };
      r.enableVertexAttribArray = function (event) {
        var r = a.currentVertexArrayObject;
        r.maxAttrib = Math.max(r.maxAttrib, event);
        r.attribs[event].enabled = true;
        return n.enableVertexAttribArray.apply(this, arguments);
      };
      r.disableVertexAttribArray = function (event) {
        var r = a.currentVertexArrayObject;
        r.maxAttrib = Math.max(r.maxAttrib, event);
        r.attribs[event].enabled = false;
        return n.disableVertexAttribArray.apply(this, arguments);
      };
      r.bindBuffer = function (event, t) {
        switch (event) {
          case r.ARRAY_BUFFER:
            a.currentArrayBuffer = t;
            break;
          case r.ELEMENT_ARRAY_BUFFER:
            a.currentVertexArrayObject.elementArrayBuffer = t;
        }
        return n.bindBuffer.apply(this, arguments);
      };
      r.getVertexAttrib = function (event, t) {
        var i = a.currentVertexArrayObject.attribs[event];
        switch (t) {
          case r.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING:
            return i.buffer;
          case r.VERTEX_ATTRIB_ARRAY_ENABLED:
            return i.enabled;
          case r.VERTEX_ATTRIB_ARRAY_SIZE:
            return i.size;
          case r.VERTEX_ATTRIB_ARRAY_STRIDE:
            return i.stride;
          case r.VERTEX_ATTRIB_ARRAY_TYPE:
            return i.type;
          case r.VERTEX_ATTRIB_ARRAY_NORMALIZED:
            return i.normalized;
          default:
            return n.getVertexAttrib.apply(this, arguments);
        }
      };
      r.vertexAttribPointer = function (event, r, t, i, s, A) {
        var o = a.currentVertexArrayObject;
        o.maxAttrib = Math.max(o.maxAttrib, event);
        var c = o.attribs[event];
        c.buffer = a.currentArrayBuffer;
        c.size = r;
        c.type = t;
        c.normalized = i;
        c.stride = s;
        c.offset = A;
        c.recache();
        return n.vertexAttribPointer.apply(this, arguments);
      };
      if (r.instrumentExtension) {
        r.instrumentExtension(this, "OES_vertex_array_object");
      }
      r.canvas.addEventListener("webglcontextrestored", function () {
        if (window.console && window.console.log) {
          window.console.log("OESVertexArrayObject emulation library context restored");
        }
        a.reset_();
      }, true);
      this.reset_();
    }
    i.prototype.VERTEX_ARRAY_BINDING_OES = 34229;
    i.prototype.reset_ = function () {
      if (this.vertexArrayObjects !== undefined) {
        for (var e = 0; e < this.vertexArrayObjects.length; ++e) {
          this.vertexArrayObjects.isAlive = false;
        }
      }
      var r = this.gl;
      this.maxVertexAttribs = r.getParameter(r.MAX_VERTEX_ATTRIBS);
      this.defaultVertexArrayObject = new t(this);
      this.currentVertexArrayObject = null;
      this.currentArrayBuffer = null;
      this.vertexArrayObjects = [this.defaultVertexArrayObject];
      this.bindVertexArrayOES(null);
    };
    i.prototype.createVertexArrayOES = function () {
      var e = new t(this);
      this.vertexArrayObjects.push(e);
      return e;
    };
    i.prototype.deleteVertexArrayOES = function (event) {
      event.isAlive = false;
      this.vertexArrayObjects.splice(this.vertexArrayObjects.indexOf(event), 1);
      if (this.currentVertexArrayObject == event) {
        this.bindVertexArrayOES(null);
      }
    };
    i.prototype.isVertexArrayOES = function (event) {
      return !!event && !!(event instanceof t) && !!event.hasBeenBound && event.ext == this;
    };
    i.prototype.bindVertexArrayOES = function (event) {
      var t = this.gl;
      if (!event || event.isAlive) {
        var i = this.original;
        var a = this.currentVertexArrayObject;
        this.currentVertexArrayObject = event || this.defaultVertexArrayObject;
        this.currentVertexArrayObject.hasBeenBound = true;
        var n = this.currentVertexArrayObject;
        if (a != n) {
          if (!a || n.elementArrayBuffer != a.elementArrayBuffer) {
            i.bindBuffer.call(t, t.ELEMENT_ARRAY_BUFFER, n.elementArrayBuffer);
          }
          var s = this.currentArrayBuffer;
          for (var A = Math.max(a ? a.maxAttrib : 0, n.maxAttrib), o = 0; o <= A; o++) {
            var c = n.attribs[o];
            var b = a ? a.attribs[o] : null;
            if (!a || c.enabled != b.enabled) {
              if (c.enabled) {
                i.enableVertexAttribArray.call(t, o);
              } else {
                i.disableVertexAttribArray.call(t, o);
              }
            }
            if (c.enabled) {
              var u = false;
              if (!a || c.buffer != b.buffer) {
                if (s != c.buffer) {
                  i.bindBuffer.call(t, t.ARRAY_BUFFER, c.buffer);
                  s = c.buffer;
                }
                u = true;
              }
              if (u || c.cached != b.cached) {
                i.vertexAttribPointer.call(t, o, c.size, c.type, c.normalized, c.stride, c.offset);
              }
            }
          }
          if (this.currentArrayBuffer != s) {
            i.bindBuffer.call(t, t.ARRAY_BUFFER, this.currentArrayBuffer);
          }
        }
      } else {
        r(t.INVALID_OPERATION, "bindVertexArrayOES: attempt to bind deleted arrayObject");
      }
    };
    (function () {
      var e = WebGLRenderingContext.prototype.getSupportedExtensions;
      WebGLRenderingContext.prototype.getSupportedExtensions = function () {
        var r = e.call(this) || [];
        if (r.indexOf("OES_vertex_array_object") < 0) {
          r.push("OES_vertex_array_object");
        }
        return r;
      };
      var r = WebGLRenderingContext.prototype.getExtension;
      WebGLRenderingContext.prototype.getExtension = function (event) {
        return r.call(this, event) || (event !== "OES_vertex_array_object" ? null : (this.__OESVertexArrayObject || (console.log("Setup OES_vertex_array_object polyfill"), this.__OESVertexArrayObject = new i(this)), this.__OESVertexArrayObject));
      };
    })();
  })();
}
Class(function DracoThread() {
  let decoderConfig;
  let decoderPending;
  function onError(opts) {
    if (opts.message.preloading) {
      console.warn(opts.er);
    }
    let plane = new PlaneGeometry(1, 1).toNonIndexed();
    let buff = [];
    let data = {};
    for (let key in plane.attributes) {
      data[key] = plane.attributes[key].array;
      buff.push(data[key].buffer);
    }
    computeBounding(data);
    opts?.resolve(data, opts.id, buff);
  }
  function decodeGeometry(draco, decoder, decoderBuffer, taskConfig) {
    const attributeIDs = taskConfig.attributeIDs;
    const attributeTypes = taskConfig.attributeTypes;
    let dracoGeometry;
    let decodingStatus;
    const geometryType = decoder.GetEncodedGeometryType(decoderBuffer);
    if (geometryType === draco.TRIANGULAR_MESH) {
      dracoGeometry = new draco.Mesh();
      decodingStatus = decoder.DecodeBufferToMesh(decoderBuffer, dracoGeometry);
    } else {
      if (geometryType !== draco.POINT_CLOUD) {
        throw new Error("DRACOLoader: Unexpected geometry type.");
      }
      dracoGeometry = new draco.PointCloud();
      decodingStatus = decoder.DecodeBufferToPointCloud(decoderBuffer, dracoGeometry);
    }
    if (!decodingStatus.ok() || dracoGeometry.ptr === 0) {
      throw new Error("DRACOLoader: Decoding failed: " + decodingStatus.error_msg());
    }
    const geometry = {
      index: null,
      attributes: []
    };
    for (const attributeName in attributeIDs) {
      const attributeType = attributeTypes[attributeName];
      let attribute;
      let attributeID;
      if (taskConfig.useUniqueIDs) {
        attributeID = attributeIDs[attributeName];
        attribute = decoder.GetAttributeByUniqueId(dracoGeometry, attributeID);
      } else {
        attributeID = decoder.GetAttributeId(dracoGeometry, draco[attributeIDs[attributeName]]);
        if (attributeID === -1) {
          continue;
        }
        attribute = decoder.GetAttribute(dracoGeometry, attributeID);
      }
      geometry.attributes.push(decodeAttribute(draco, decoder, dracoGeometry, attributeName, attributeType, attribute));
    }
    if (geometryType === draco.TRIANGULAR_MESH) {
      geometry.index = decodeIndex(draco, decoder, dracoGeometry);
    }
    draco.destroy(dracoGeometry);
    return geometry;
  }
  function decodeIndex(draco, decoder, dracoGeometry) {
    const numIndices = dracoGeometry.num_faces() * 3;
    const byteLength = numIndices * 4;
    const ptr = draco._malloc(byteLength);
    decoder.GetTrianglesUInt32Array(dracoGeometry, byteLength, ptr);
    const index = new Uint32Array(draco.HEAPF32.buffer, ptr, numIndices).slice();
    draco._free(ptr);
    return {
      array: index,
      itemSize: 1
    };
  }
  function decodeAttribute(draco, decoder, dracoGeometry, attributeName, attributeType, attribute) {
    const numComponents = attribute.num_components();
    const numValues = dracoGeometry.num_points() * numComponents;
    const byteLength = numValues * attributeType.BYTES_PER_ELEMENT;
    const dataType = getDracoDataType(draco, attributeType);
    const ptr = draco._malloc(byteLength);
    decoder.GetAttributeDataArrayForAllPoints(dracoGeometry, attribute, dataType, byteLength, ptr);
    const array = new attributeType(draco.HEAPF32.buffer, ptr, numValues).slice();
    draco._free(ptr);
    return {
      name: attributeName,
      array: array,
      itemSize: numComponents
    };
  }
  function getDracoDataType(draco, attributeType) {
    switch (attributeType) {
      case Float32Array:
        return draco.DT_FLOAT32;
      case Int8Array:
        return draco.DT_INT8;
      case Int16Array:
        return draco.DT_INT16;
      case Int32Array:
        return draco.DT_INT32;
      case Uint8Array:
        return draco.DT_UINT8;
      case Uint16Array:
        return draco.DT_UINT16;
      case Uint32Array:
        return draco.DT_UINT32;
    }
  }
  this.loadDraco = function (event, id) {
    const message = event;
    switch (message.type) {
      case "init":
        decoderConfig = message.decoderConfig;
        decoderPending = new Promise(function (pendingResolve) {
          decoderConfig.onModuleLoaded = function (draco) {
            pendingResolve({
              draco: draco
            });
            resolve({}, id);
          };
          DracoDecoderModule(decoderConfig);
        });
        break;
      case "decode_buffer_gltf":
        ((dracoBuffer, dataAttrib) => {
          const buffer = dracoBuffer;
          const attributeIDs = {};
          const attributeTypes = {};
          const TYPE_ARRAY = {
            5121: Uint8Array,
            5122: Int16Array,
            5123: Uint16Array,
            5125: Uint32Array,
            5126: Float32Array,
            "image/jpeg": Uint8Array,
            "image/png": Uint8Array
          };
          dataAttrib.forEach(att => {
            const name = att.name;
            attributeIDs[name] = att.id;
            attributeTypes[name] = TYPE_ARRAY[att.type];
          });
          const taskConfig = {
            attributeIDs: attributeIDs,
            attributeTypes: attributeTypes,
            useUniqueIDs: true
          };
          decoderPending.then(module => {
            const draco = module.draco;
            const decoder = new draco.Decoder();
            const decoderBuffer = new draco.DecoderBuffer();
            decoderBuffer.Init(new Int8Array(buffer), buffer.byteLength);
            try {
              const geometry = decodeGeometry(draco, decoder, decoderBuffer, taskConfig);
              const buffers = geometry.attributes.map(attr => attr.array.buffer);
              if (geometry.index) {
                buffers.push(geometry.index.array.buffer);
              }
              const response = {};
              if (geometry.index) {
                response.index = geometry.index.array;
              }
              geometry.attributes.forEach(att => {
                response[att.name] = att.array;
                response[`${att.name}ItemSize`] = att.itemSize;
              });
              if (response.position) {
                computeBounding(response);
              }
              resolve(response, id, buffers);
            } catch (error) {
              onError({
                message: message,
                er: `Parsing error on Draco file ${message.path}.`,
                resolve: resolve,
                id: id
              });
            } finally {
              draco.destroy(decoderBuffer);
              draco.destroy(decoder);
            }
          });
        })(message.buffer, message.dataAttrib);
        break;
      case "decode":
        fetch(message.path).then(resolve => {
          if (!resolve.ok) {
            throw new Error();
          }
          return resolve.arrayBuffer();
        }).then(dracoBuffer => {
          const decoder = new TextDecoder();
          const jsonSize = parseInt(decoder.decode(dracoBuffer.slice(0, 10)));
          const jsonData = JSON.parse(decoder.decode(dracoBuffer.slice(10, 10 + jsonSize)));
          const buffer = dracoBuffer.slice(10 + jsonSize);
          const TYPED_ARRAYS = Object.values(Geometry.TYPED_ARRAYS);
          const attributeIDs = {};
          const attributeTypes = {};
          jsonData.attributes.forEach((att, i) => {
            const name = att[0];
            attributeIDs[name] = i;
            attributeTypes[name] = TYPED_ARRAYS[att[1]];
          });
          const taskConfig = {
            attributeIDs: attributeIDs,
            attributeTypes: attributeTypes,
            useUniqueIDs: true
          };
          const isMesh = jsonData.type === 0;
          decoderPending.then(module => {
            const draco = module.draco;
            const decoder = new draco.Decoder();
            const decoderBuffer = new draco.DecoderBuffer();
            decoderBuffer.Init(new Int8Array(buffer), buffer.byteLength);
            try {
              const geometry = decodeGeometry(draco, decoder, decoderBuffer, taskConfig);
              const buffers = geometry.attributes.map(attr => attr.array.buffer);
              if (isMesh && geometry.index) {
                buffers.push(geometry.index.array.buffer);
              }
              const response = {
                _type: "BufferGeometry",
                userData: jsonData.userData || {}
              };
              response.userData.dracoType = jsonData.type;
              if (isMesh && geometry.index) {
                response.index = geometry.index.array;
              }
              geometry.attributes.forEach(att => {
                response[att.name] = att.array;
                response[`${att.name}ItemSize`] = att.itemSize;
              });
              if (isMesh && response.position) {
                computeBounding(response);
              }
              resolve(response, id, buffers);
            } catch (error) {
              onError({
                message: message,
                er: `Parsing error on Draco file ${message.path}.`,
                resolve: resolve,
                id: id
              });
            } finally {
              draco.destroy(decoderBuffer);
              draco.destroy(decoder);
            }
          });
        }).catch(() => {
          onError({
            message: message,
            er: `Network error: Draco file (${message.path}) could not be loaded.`,
            resolve: resolve,
            id: id
          });
        });
    }
  };
  this.decodeGeometry = decodeGeometry;
  this.decodeIndex = decodeIndex;
  this.decodeAttribute = decodeAttribute;
  this.getDracoDataType = getDracoDataType;
  this.onError = onError;
}, "static");
Class(function GLTFLoader() {
  Inherit(this, Component);
  const _this = this;
  const TYPE_ARRAY = {
    5121: Uint8Array,
    5122: Int16Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
    "image/jpeg": Uint8Array,
    "image/png": Uint8Array
  };
  const TYPE_SIZE = {
    SCALAR: 1,
    VEC2: 2,
    VEC3: 3,
    VEC4: 4,
    MAT2: 4,
    MAT3: 9,
    MAT4: 16
  };
  const ATTRIBUTES = {
    POSITION: "position",
    NORMAL: "normal",
    TANGENT: "tangent",
    TEXCOORD_0: "uv",
    TEXCOORD_1: "uv2",
    COLOR_0: "color",
    WEIGHTS_0: "skinWeight",
    JOINTS_0: "skinIndex"
  };
  let _sceneLayout;
  let _path;
  let _id;
  new Matrix4();
  _this.textures = null;
  let _dracoLoaded = null;
  _this.parse = async function (path, sceneLayout) {
    let name = (path = Assets.getPath(path)).split("/");
    name = name[name.length - 1];
    console.log(name);
    name = name.split(".")[0];
    _id = name;
    _path = path;
    if (sceneLayout) {
      _sceneLayout = _this.initClass(SceneLayout, name);
    }
    let json;
    let binary;
    let nodes = null;
    if (String(path).indexOf(".glb") > 0) {
      let data = await _this.loadBinary(_path);
      json = data.json;
      binary = data.binary;
    }
    if (String(path).indexOf(".gltf") > 0) {
      json = await fetch(path).then(resolve => resolve.json());
      binary = await Promise.all(json.buffers.map(buffer => {
        const uri = this.resolveURI(buffer.uri);
        return fetch(uri).then(resolve => resolve.arrayBuffer());
      }));
      binary = binary[0];
    }
    const desc = json;
    const buffers = binary;
    let dracoRequired = false;
    if (desc.extensionsRequired) {
      desc.extensionsRequired.forEach(extension => {
        if (extension === "KHR_draco_mesh_compression") {
          dracoRequired = true;
        }
      });
    }
    if (dracoRequired) {
      (function loadDracoLib() {
        _dracoLoaded = Promise.create();
        const useJS = typeof WebAssembly != "object";
        const libFolder = "~assets/js/lib/_draco/";
        const libs = useJS ? [`${libFolder}draco_decoder.js`] : [`${libFolder}draco_wasm_wrapper.js`, `${libFolder}draco_decoder.wasm`];
        Promise.all(libs.map((url, i) => fetch(Assets.getPath(url)).then(resolve => {
          if (!resolve.ok) {
            throw new Error();
          }
          if (i === 0) {
            return resolve.text();
          } else {
            return resolve.arrayBuffer();
          }
        }))).then(async loadedLibs => {
          Thread.upload(["function loadDraco() {", "/* draco decoder */", loadedLibs[0], "", "/* worker */", "", "let decoderConfig, decoderPending;", "", DracoThread.onError.toString(), DracoThread.decodeGeometry.toString(), DracoThread.decodeIndex.toString(), DracoThread.decodeAttribute.toString(), DracoThread.getDracoDataType.toString(), "", "return " + DracoThread.loadDraco.toString(), "};"].join("\n"));
          const pool = Thread.shared(true).array;
          const decoderConfig = useJS ? {} : {
            wasmBinary: loadedLibs[1]
          };
          pool.forEach(target => target.importCode("self.loadDraco = loadDraco();"));
          await Promise.all(pool.map(target => target.loadDraco({
            type: "init",
            decoderConfig: decoderConfig
          })));
          _dracoLoaded.resolve();
        }).catch(() => {
          console.warn("Draco libs could not be loaded. Fallback to .json");
          _dracoLoaded.reject();
        });
      })();
      await _dracoLoaded;
    }
    const bufferViews = _this.parseBufferViews(desc, buffers);
    const images = await _this.parseImages(desc, bufferViews);
    const textures = await _this.parseTextures(desc, images);
    await Promise.all(textures).then(values => {
      _this.textures = values;
    });
    const materials = await _this.parseMaterials(desc, textures);
    meshes = await _this.parseMeshes(desc, bufferViews, materials);
    nodes = await _this.parseNodes(desc, meshes);
    return nodes;
  };
  this.loadBinary = async function (path) {
    let json;
    let binary;
    let result = Promise.create();
    fetch(path).then(resolve => {
      if (!resolve.ok) {
        throw new Error();
      }
      return resolve.arrayBuffer();
    }).then(async gltfBuffer => {
      const BINARY_EXTENSION_CHUNK_TYPES_JSON = 1313821514;
      const BINARY_EXTENSION_CHUNK_TYPES_BIN = 5130562;
      const headerView = new DataView(gltfBuffer, 0, 12);
      const decoder = new TextDecoder();
      let header_magic = decoder.decode(gltfBuffer.slice(0, 4));
      let header_version = headerView.getUint32(4, true);
      let header_length = headerView.getUint32(8, true);
      if (header_magic !== "glTF") {
        throw new Error("GLTFLoader: Unsupported glTF-Binary header.");
      }
      if (header_version < 2) {
        throw new Error("GLTFLoader: Legacy binary file detected.");
      }
      const chunkContentsLength = header_length - 12;
      const chunkView = new DataView(gltfBuffer, 12);
      let chunkIndex = 0;
      let _content = null;
      while (chunkIndex < chunkContentsLength) {
        const chunkLength = chunkView.getUint32(chunkIndex, true);
        chunkIndex += 4;
        const chunkType = chunkView.getUint32(chunkIndex, true);
        chunkIndex += 4;
        if (chunkType === BINARY_EXTENSION_CHUNK_TYPES_JSON) {
          const contentArray = new Uint8Array(gltfBuffer, 12 + chunkIndex, chunkLength);
          _content = decoder.decode(contentArray);
        } else if (chunkType === BINARY_EXTENSION_CHUNK_TYPES_BIN) {
          const byteOffset = 12 + chunkIndex;
          binary = gltfBuffer.slice(byteOffset, byteOffset + chunkLength);
        }
        chunkIndex += chunkLength;
      }
      if (_content === null) {
        throw new Error("GLTFLoader: JSON content not found.");
      }
      json = JSON.parse(_content);
      console.log(json);
      if (json.asset === undefined || json.asset.version[0] < 2) {
        if (onError) {
          onError(new Error("GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));
        }
      } else {
        result.resolve();
      }
    });
    await result;
    return {
      json: json,
      binary: binary
    };
  };
  this.parseBufferViews = function (desc, buffers) {
    if (!desc.bufferViews) {
      return null;
    }
    const bufferViews = desc.bufferViews.map(o => Object.assign({}, o));
    desc.accessors.forEach(({
      bufferView: i,
      componentType: componentType
    }) => {
      if (i < bufferViews.length) {
        bufferViews[i].componentType = componentType;
      }
    });
    bufferViews.forEach(({
      byteOffset = 0,
      byteLength: byteLength,
      componentType: componentType
    }, i) => {
      bufferViews[i].data = buffers.slice(byteOffset, byteOffset + byteLength);
    });
    return bufferViews;
  };
  this.parseMeshes = function (desc, bufferViews, materials) {
    if (desc.meshes) {
      return desc.meshes.map(({
        name: name,
        primitives: primitives
      }, index1) => {
        let shader = Utils3D.getTestShader();
        shader.side = Shader.DOUBLE_SIDE;
        primitives = this.parsePrimitives(primitives, desc, bufferViews, materials).map(async ({
          geometry: geometry,
          materialDefinition: materialDefinition
        }, index2) => {
          let setupShader = el => {
            if (!materialDefinition) {
              return;
            }
            let shader = el.shader;
            if (materialDefinition.baseColorTexture) {
              materialDefinition.baseColorTexture.texture.then(resolve => {
                if (shader.get("tMap")) {
                  shader.set("tMap", resolve);
                }
                if (shader.get("tBaseColor")) {
                  shader.set("tBaseColor", resolve);
                }
              });
            }
            if (materialDefinition.normalTexture) {
              materialDefinition.normalTexture.texture.then(resolve => {
                if (shader.get("tNormal")) {
                  shader.set("tNormal", resolve);
                }
              });
            }
            if (materialDefinition.metallicRoughnessTexture) {
              materialDefinition.metallicRoughnessTexture.texture.then(resolve => {
                if (shader.get("tMRO")) {
                  shader.set("tMRO", resolve);
                }
              });
            }
          };
          await geometry.ready;
          if (_sceneLayout) {
            let naming = `${_id}_mesh_${index1}_${index2}`;
            if (name) {
              naming = naming.concat(`_${name}`);
            }
            naming = naming.replace(/ /g, "_");
            let mesh = _sceneLayout.exists(naming) !== undefined ? await _sceneLayout.getLayer(naming) : null;
            if (mesh) {
              mesh.geometry = geometry;
            } else {
              let id = await _sceneLayout._createLayer(`${_id}_meshes`, true);
              mesh = await _sceneLayout.getLayer(String(id));
              mesh.geometry = geometry;
              _sceneLayout._rename(id, String(id), naming);
            }
            setupShader(mesh);
            return mesh;
          }
          {
            let mesh = new Mesh(geometry, shader);
            setupShader(mesh);
            return mesh;
          }
        });
        return primitives;
      });
    } else {
      return null;
    }
  };
  this.parsePrimitives = function (primitives, desc, bufferViews, materials) {
    return primitives.map(({
      attributes: attributes,
      indices: indices,
      material: materialIndex,
      extensions: extensions
    }) => {
      let materialDefinition = null;
      if (materialIndex !== undefined) {
        materialDefinition = materials[materialIndex];
      }
      let geometry = new Geometry();
      geometry.ready = Promise.create();
      if (extensions && extensions.KHR_draco_mesh_compression) {
        const attribs = extensions.KHR_draco_mesh_compression.attributes;
        let dataAttrib = [];
        for (let attribute in attributes) {
          let index = attributes[attribute];
          let id = attribs[attribute];
          let {
            componentType: componentType
          } = desc.accessors[index];
          dataAttrib.push({
            name: attribute,
            id: id,
            type: componentType
          });
        }
        const {
          data: data
        } = bufferViews[extensions.KHR_draco_mesh_compression.bufferView];
        Thread.shared().loadDraco({
          type: "decode_buffer_gltf",
          buffer: data,
          dataAttrib: dataAttrib
        }).then(resolve => {
          for (let att in resolve) {
            if (resolve[att].length > 0 && att !== "index") {
              let attributeName = ATTRIBUTES[att];
              let info = new GeometryAttribute(resolve[att], resolve[`${att}ItemSize`]);
              geometry.addAttribute(attributeName, info);
            }
            if (att === "index") {
              geometry.index = resolve[att];
            }
          }
          geometry.ready.resolve();
        });
      } else {
        for (let attr in attributes) {
          let buffer = this.parseAccessor(attributes[attr], desc, bufferViews);
          let data = new GeometryAttribute(buffer.data, buffer.size);
          geometry.addAttribute(ATTRIBUTES[attr], data);
        }
        if (indices !== undefined) {
          let buffer = this.parseAccessor(indices, desc, bufferViews);
          geometry.index = buffer.data;
        }
        geometry.ready.resolve();
      }
      return {
        geometry: geometry,
        materialDefinition: materialDefinition
      };
    });
  };
  this.parseAccessor = function (index, desc, bufferViews, _bufferViewIndex = null) {
    let {
      bufferView: bufferViewIndex,
      byteOffset = 0,
      componentType: componentType,
      normalized = false,
      count: count,
      type: type,
      min: min,
      max: max
    } = desc.accessors[index];
    if (_bufferViewIndex !== null) {
      bufferViewIndex = _bufferViewIndex;
    }
    const {
      data: data,
      buffer: buffer,
      byteStride = 0
    } = bufferViews[bufferViewIndex];
    const size = TYPE_SIZE[type];
    return {
      data: new (0, TYPE_ARRAY[componentType])(data, byteOffset),
      size: size,
      type: componentType,
      normalized: normalized,
      buffer: buffer,
      stride: byteStride,
      offset: byteOffset,
      count: count,
      min: min,
      max: max
    };
  };
  this.parseNodes = async function (desc, meshes) {
    if (!desc.nodes) {
      return null;
    }
    let nodes = desc.nodes.map(async ({
      matrix: matrix,
      mesh: meshIndex,
      rotation: rotation,
      scale: scale,
      translation: translation,
      name: name
    }, index) => {
      let node = new Group();
      if (_sceneLayout) {
        let naming = `${_id}_hierarchy_${index}`;
        if (name) {
          naming = naming.concat(`_${name}`);
        }
        naming = naming.replace(/ /g, "_");
        let exists = _sceneLayout.exists(naming);
        node = exists ? await _sceneLayout.getLayer(naming) : null;
        if (!node) {
          let ref = await _sceneLayout._createLayer(`${_id}_hierarchy`, true);
          node = await _sceneLayout.getLayer(String(ref));
          _sceneLayout._rename(ref, String(ref), naming);
        }
        node.geometry = new PlaneGeometry(0, 0, 1, 1);
        node._parent = null;
      }
      if (name) {
        node.name = name;
      }
      if (matrix) {
        let m = new Matrix4().set(...matrix);
        m = m.transpose();
        node.matrix.copy(m);
        node.matrix.decompose(node.position, node.quaternion, node.scale);
      } else if (rotation || scale || translation) {
        if (rotation) {
          node.quaternion.set(...rotation);
        }
        if (scale) {
          node.scale.set(...scale);
        }
        if (translation) {
          node.position.set(...translation);
        }
        node.updateMatrix();
      }
      if (meshIndex !== undefined) {
        meshes[meshIndex].forEach(async mesh => {
          mesh.then(resolve => {
            node.add(resolve);
          });
        });
      }
      return node;
    });
    await Promise.all(nodes).then(values => {
      nodes = values;
    });
    desc.nodes.forEach(({
      children = []
    }, i) => {
      children.forEach(childIndex => {
        nodes[i].add(nodes[childIndex]);
      });
    });
    return nodes.filter(node => {
      if (node._parent == null) {
        return node;
      }
    });
  };
  this.parseTextures = function (desc, images) {
    if (desc.textures) {
      return desc.textures.map(textureInfo => _this.createTexture(desc, images, textureInfo));
    } else {
      return null;
    }
  };
  this.createTexture = async function (desc, images, {
    sampler: samplerIndex,
    source: sourceIndex,
    name: name,
    extensions: extensions,
    extras: extras
  }) {
    if (sourceIndex === undefined && extensions) {
      console.warn("extensions required to load texture");
      return;
    }
    const image = images[sourceIndex];
    if (image.texture) {
      return image.texture;
    }
    const sampler = samplerIndex !== undefined ? desc.samplers[samplerIndex] : null;
    let options = {};
    if (sampler) {
      ["magFilter", "minFilter", "wrapS", "wrapT"].forEach(prop => {
        if (sampler[prop]) {
          options[prop] = sampler[prop];
        }
      });
    }
    await image.ready;
    const texture = new Texture(image);
    texture.name = name;
    texture.flipY = false;
    texture.wrapS = texture.wrapT = Texture.REPEAT;
    image.texture = texture;
    return texture;
  };
  this.parseImages = async function (desc, bufferViews) {
    if (desc.images) {
      return await Promise.all(desc.images.map(async ({
        uri: uri,
        bufferView: bufferViewIndex,
        mimeType: mimeType,
        name: name
      }) => {
        if (mimeType === "image/ktx2") {
          console.warn("image type is ktx2, update the loader to support this type");
          return null;
        }
        const image = new Image();
        image.name = name;
        if (uri) {
          image.src = this.resolveURI(uri);
        } else if (bufferViewIndex !== undefined) {
          const {
            data: data
          } = bufferViews[bufferViewIndex];
          const blob = new Blob([data], {
            type: mimeType
          });
          image.src = URL.createObjectURL(blob);
        }
        image.ready = new Promise(resolve => {
          image.onload = () => resolve();
        });
        return image;
      }));
    } else {
      return null;
    }
  };
  this.resolveURI = function (uri) {
    let dir = _path.split("/");
    dir.pop();
    dir = dir.join("/");
    if (typeof uri != "string" || uri === "") {
      return "";
    } else {
      if (/^https?:\/\//i.test(dir) && /^\//.test(uri)) {
        dir = dir.replace(/(^https?:\/\/[^\/]+).*/i, "$1");
      }
      if (/^(https?:)?\/\//i.test(uri) || /^data:.*,.*$/i.test(uri) || /^blob:.*$/i.test(uri)) {
        return uri;
      } else {
        return dir + "/" + uri;
      }
    }
  };
  this.parseMaterials = function (desc, textures) {
    if (desc.materials) {
      return desc.materials.map(({
        name: name,
        extensions: extensions,
        extras: extras,
        pbrMetallicRoughness = {},
        normalTexture: normalTexture,
        occlusionTexture: occlusionTexture,
        emissiveTexture: emissiveTexture,
        emissiveFactor = [0, 0, 0],
        alphaMode = "OPAQUE",
        alphaCutoff = 0.5,
        doubleSided = false
      }) => {
        const {
          baseColorFactor = [1, 1, 1, 1],
          baseColorTexture: baseColorTexture,
          metallicFactor = 1,
          roughnessFactor = 1,
          metallicRoughnessTexture: metallicRoughnessTexture
        } = pbrMetallicRoughness;
        if (baseColorTexture) {
          baseColorTexture.texture = textures[baseColorTexture.index];
        }
        if (normalTexture) {
          normalTexture.texture = textures[normalTexture.index];
        }
        if (metallicRoughnessTexture) {
          metallicRoughnessTexture.texture = textures[metallicRoughnessTexture.index];
        }
        if (occlusionTexture) {
          occlusionTexture.texture = textures[occlusionTexture.index];
        }
        if (emissiveTexture) {
          emissiveTexture.texture = textures[emissiveTexture.index];
        }
        return {
          name: name,
          extensions: extensions,
          extras: extras,
          baseColorFactor: baseColorFactor,
          baseColorTexture: baseColorTexture,
          metallicFactor: metallicFactor,
          roughnessFactor: roughnessFactor,
          metallicRoughnessTexture: metallicRoughnessTexture,
          normalTexture: normalTexture,
          occlusionTexture: occlusionTexture,
          emissiveTexture: emissiveTexture,
          emissiveFactor: emissiveFactor,
          alphaMode: alphaMode,
          alphaCutoff: alphaCutoff,
          doubleSided: doubleSided
        };
      });
    } else {
      return null;
    }
  };
});
Class(function GeomThread() {
  Inherit(this, Component);
  const _this = this;
  var _cache = {};
  var _cacheWait = {};
  var _receive = {};
  var _dracoLoaded = null;
  function computeBounding(data) {
    let geom = new Geometry();
    geom.addAttribute("position", new GeometryAttribute(data.position, 3));
    if (data.index) {
      geom.setIndex(data.index);
    }
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    data.boundingBox = geom.boundingBox;
    data.boundingSphere = geom.boundingSphere;
  }
  function loadGeometry(event, id) {
    get(event.path).then(data => {
      let buffers = [];
      if (data.data && data.metadata?.type) {
        let bufferList = {
          _type: data.metadata.type
        };
        let jsonData = data.data;
        if (jsonData.index) {
          bufferList.index = new Geometry.TYPED_ARRAYS[jsonData.index.type](jsonData.index.array);
          buffers.push(bufferList.index.buffer);
        }
        for (let key in jsonData.attributes) {
          let attrib = jsonData.attributes[key];
          bufferList[key] = new Geometry.TYPED_ARRAYS[attrib.type](attrib.array);
          bufferList[`${key}ItemSize`] = attrib.itemSize;
          buffers.push(bufferList[key].buffer);
        }
        if (bufferList.position) {
          computeBounding(bufferList);
        }
        if (data.userData) {
          bufferList.userData = data.userData;
        }
        resolve(bufferList, id, buffers);
      } else {
        for (let key in data) {
          if (key != "bones") {
            if (Array.isArray(data[key])) {
              const ArrayType = key == "index" ? Geometry.arrayNeedsUint32(data[key]) ? Uint32Array : Uint16Array : Float32Array;
              data[key] = new ArrayType(data[key]);
              buffers.push(data[key].buffer);
            } else if (data[key].length > 0) {
              buffers.push(data[key].buffer);
            }
          }
        }
        computeBounding(data);
        if (event.custom) {
          self[event.custom](data);
        }
        resolve(data, id, buffers);
      }
    }).catch(er => {
      if (!event.preloading) {
        console.error(er);
      }
      let plane = new PlaneGeometry(1, 1).toNonIndexed();
      let buffers = [];
      let data = {};
      for (let key in plane.attributes) {
        data[key] = plane.attributes[key].array;
        buffers.push(data[key].buffer);
      }
      computeBounding(data);
      resolve(data, id, buffers);
    });
  }
  function geom_useFn(error) {
    Global.FNS ||= [];
    Global.FNS.push(error.name);
  }
  function loadDracoLib() {
    _dracoLoaded = Promise.create();
    const useJS = typeof WebAssembly != "object";
    const libFolder = "~assets/js/lib/_draco/";
    const libs = useJS ? [`${libFolder}draco_decoder.js`] : [`${libFolder}draco_wasm_wrapper.js`, `${libFolder}draco_decoder.wasm`];
    Promise.all(libs.map((url, i) => fetch(Assets.getPath(url)).then(resolve => {
      if (!resolve.ok) {
        throw new Error();
      }
      if (i === 0) {
        return resolve.text();
      } else {
        return resolve.arrayBuffer();
      }
    }))).then(async loadedLibs => {
      Thread.upload(["function loadDraco() {", "/* draco decoder */", loadedLibs[0], "", "/* worker */", "", "let decoderConfig, decoderPending;", "", DracoThread.onError.toString(), DracoThread.decodeGeometry.toString(), DracoThread.decodeIndex.toString(), DracoThread.decodeAttribute.toString(), DracoThread.getDracoDataType.toString(), "", "return " + DracoThread.loadDraco.toString(), "};"].join("\n"));
      const pool = Thread.shared(true).array;
      const decoderConfig = useJS ? {} : {
        wasmBinary: loadedLibs[1]
      };
      pool.forEach(target => target.importCode("self.loadDraco = loadDraco();"));
      await Promise.all(pool.map(target => target.loadDraco({
        type: "init",
        decoderConfig: decoderConfig
      })));
      _dracoLoaded.resolve();
    }).catch(() => {
      console.warn("Draco libs could not be loaded. Fallback to .json");
      _dracoLoaded.reject();
    });
  }
  function parseGeometry(data, path, custom) {
    let geometry;
    if (custom && _receive[custom]) {
      geometry = _receive[custom](data);
    } else {
      let geom = new Geometry();
      if (data._type) {
        for (key in data) {
          if (key !== "_type" && !key.endsWith("ItemSize")) {
            switch (key) {
              case "userData":
                geom.userData = data.userData;
                break;
              case "boundingBox":
                geom.boundingBox = new Box3(new Vector3().set(data.boundingBox.min.x, data.boundingBox.min.y, data.boundingBox.min.z), new Vector3().set(data.boundingBox.max.x, data.boundingBox.max.y, data.boundingBox.max.z));
                break;
              case "boundingSphere":
                geom.boundingSphere = new Sphere(new Vector3().set(data.boundingSphere.center.x, data.boundingSphere.center.y, data.boundingSphere.center.z), data.boundingSphere.radius);
                break;
              case "index":
                geom.setIndex(data.index);
                break;
              default:
                if (data[`${key}ItemSize`]) {
                  geom.addAttribute(key, new GeometryAttribute(data[key], data[`${key}ItemSize`]));
                }
            }
          }
        }
      } else {
        geom.addAttribute("position", new GeometryAttribute(data.position, 3));
        geom.addAttribute("normal", new GeometryAttribute(data.normal || data.position.length, 3));
        geom.addAttribute("uv", new GeometryAttribute(data.uv || data.position.length / 3 * 2, 2));
        if (data.uv2) {
          geom.addAttribute("uv2", new GeometryAttribute(data.uv2, 2));
        }
        if (data.vdata) {
          geom.addAttribute("vdata", new GeometryAttribute(data.vdata, 3));
        }
        if (data.index) {
          geom.setIndex(data.index);
        }
        if (data.skinIndex) {
          geom.addAttribute("skinIndex", new GeometryAttribute(data.skinIndex, 4));
        }
        if (data.skinWeight) {
          geom.addAttribute("skinWeight", new GeometryAttribute(data.skinWeight, 4));
        }
        if (data.rig || data.bones) {
          geom.bones = (data.rig ? data.rig.bones : data.bones).slice(0);
        }
        geom.boundingBox = new Box3(new Vector3().set(data.boundingBox.min.x, data.boundingBox.min.y, data.boundingBox.min.z), new Vector3().set(data.boundingBox.max.x, data.boundingBox.max.y, data.boundingBox.max.z));
        geom.boundingSphere = new Sphere(new Vector3().set(data.boundingSphere.center.x, data.boundingSphere.center.y, data.boundingSphere.center.z), data.boundingSphere.radius);
      }
      geometry = geom;
      geom._src = path;
    }
    if (!geometry.attributes.position) {
      throw `GeomThread :: Malformed geometry is missing position data. ${path}`;
    }
    if (_this.caching) {
      _cache[path] = geometry;
    }
    _cacheWait[path]?.resolve(geometry);
  }
  this.caching = true;
  (async function () {
    await Hydra.ready();
    Thread.upload(loadGeometry, geom_useFn, computeBounding);
  })();
  this.loadGeometry = function (path, custom, preloading) {
    if (!Device.graphics.gpu) {
      return Promise.resolve(new PlaneGeometry(1, 1));
    }
    if (_cache[path]) {
      return Promise.resolve(_cache[path]);
    }
    let cacheBust = false;
    if (path.includes("?")) {
      path = path.split("?")[0];
      cacheBust = "?" + Utils.timestamp();
    }
    let isBinary = path.endsWith(".bin");
    if (!path.includes("http")) {
      if (!Hydra.LOCAL) {
        cacheBust = false;
      }
      if (!path.includes("assets/geometry/")) {
        path = "assets/geometry/" + path;
      }
      if (!path.includes(".")) {
        path += ".json";
      }
      if (cacheBust) {
        path += cacheBust;
      }
    }
    path = Thread.absolutePath(Assets.getPath(path));
    if (_this.caching) {
      if (_cacheWait[path]) {
        return _cacheWait[path];
      }
      _cacheWait[path] = Promise.create();
    }
    if (isBinary) {
      if (!_dracoLoaded) {
        loadDracoLib();
      }
      _dracoLoaded.then(() => {
        Thread.shared().loadDraco({
          type: "decode",
          path: path,
          custom: custom,
          preloading: preloading
        }).then(data => parseGeometry(data, path, custom));
      }).catch(() => {
        path = path.replace(".bin", ".json");
        Thread.shared().loadGeometry({
          path: path,
          custom: custom,
          preloading: preloading
        }).then(data => parseGeometry(data, path, custom));
      });
    } else {
      Thread.shared().loadGeometry({
        path: path,
        custom: custom,
        preloading: preloading
      }).then(data => parseGeometry(data, path, custom));
    }
    return _cacheWait[path];
  };
  this.removeFromCache = function (path) {
    if (!path.includes("assets/geometry/")) {
      path = "assets/geometry/" + path;
    }
    if (!path.includes(".")) {
      path += ".json";
    }
    path = Thread.absolutePath(Assets.getPath(path));
    delete _cache[path];
    delete _cacheWait[path];
  };
  this.loadDracoLib = function () {
    if (!_dracoLoaded) {
      loadDracoLib();
    }
    return _dracoLoaded;
  };
  this.loadSkinnedGeometry = function (path, custom, preloading) {
    return this.loadGeometry(path, custom, preloading);
  };
  this.customFunction = function (fn, receive) {
    let name = Thread.upload(fn);
    name = name[0];
    t.geom_useFn({
      name: name
    });
    _receive[name] = receive;
  };
}, "static");
Class(function InstanceMesh(_mesh, _shader, _group, _input) {
  Inherit(this, Component);
  const _this = this;
  var _config;
  var _frustumCulled = false;
  var _blankShader;
  var _instanceGroup;
  function initHotReload() {
    _mesh.cacheGeom = _mesh.geometry.clone();
    _this.events.sub(SceneLayout.HOTLOAD_GEOMETRY, ({
      file: file
    }) => {
      if (_mesh.geometry?._src?.includes(file)) {
        GeomThread.loadGeometry(file).then(_ => {
          createInstanceMesh(_config.getFilePath("json"));
        });
      }
      if (file.includes(_config.getFilePath("json"))) {
        createInstanceMesh(_config.getFilePath("json"));
      }
    });
  }
  async function createInstanceMesh(file) {
    if (!file) {
      return;
    }
    let isBinary = file.includes(".bin");
    let data;
    if (!file.includes("assets/geometry")) {
      file = `assets/geometry/${file}`;
    }
    if (!isBinary && !file.includes(".json")) {
      file += ".json";
    }
    if (_mesh.cacheGeom) {
      file += "?" + Utils.timestamp();
    }
    if (_mesh.instanceMesh) {
      _mesh.instanceMesh.visible = false;
    }
    if (isBinary) {
      await GeomThread.loadDracoLib();
      data = await Thread.shared().loadDraco({
        type: "decode",
        path: Thread.absolutePath(Assets.getPath(file))
      });
    } else {
      data = await Thread.shared().parseInstanceMesh({
        url: Thread.absolutePath(Assets.getPath(file))
      });
    }
    let isStatic = !_config.get("dynamic");
    _this.batch = _this.initClass(MeshBatch, {
      visibilityCheck: !isStatic
    });
    _mesh._parent.add(_this.batch.group);
    _this.batch.static = isStatic;
    _this.batch.frustumCulled = _frustumCulled;
    _this.batch.onMeshCreated = mesh => {
      let geom = mesh.geometry;
      for (let key in data) {
        if (["_type", "userData", "offset", "orientation", "scale"].includes(key)) {
          continue;
        }
        let itemSize = data[`${key}ItemSize`];
        if (typeof itemSize == "number") {
          geom.addAttribute(key, new GeometryAttribute(data[key], itemSize, 1, _this.batch.useDynamic));
        }
      }
      let instances = [];
      for (let index = 0; index < count; index++) {
        instances.push(index);
      }
      geom.addAttribute("instance", new GeometryAttribute(new Float32Array(instances), 1, 1));
      _mesh.instanceMesh = mesh;
      mesh.position.copy(_mesh.position);
      mesh.quaternion.copy(_mesh.quaternion);
      mesh.scale.copy(_mesh.scale);
      mesh.geometry.maxInstancedCount = _this.maxInstancedCount * _this.instanceMultiplier;
      _mesh.instanceMeshReady.resolve();
    };
    if (!data.offsetItemSize) {
      return;
    }
    let count = data.offset.length / data.offsetItemSize;
    for (let index = 0; index < count; ++index) {
      let m = new Mesh(_mesh.cacheGeom || _mesh.geometry, _mesh.shader);
      m.position.fromArray(data.offset, index * data.offsetItemSize);
      if (data.orientation) {
        m.quaternion.fromArray(data.orientation, index * data.orientationItemSize);
      }
      if (data.scale) {
        m.scale.fromArray(data.scale, index * data.scaleItemSize);
      }
      m.renderOrder = _mesh.renderOrder;
      m.castShadow = _mesh.castShadow;
      m.frustumCulled = false;
      m.renderOrder = _mesh.renderOrder;
      m.castShadow = _mesh.castShadow;
      m.receiveLight = _mesh.receiveLight;
      m.shader.neverRender = false;
      _this.batch.add(m);
      m.shader.neverRender = false;
      m.shader = _blankShader;
      _instanceGroup.add(m);
    }
    let test = _config.get("test");
    if (test) {
      _this.instanceMultiplier = eval(test);
    }
    if (_this.maxInstancedCount === undefined) {
      _this.maxInstancedCount = count;
    }
    if (isStatic) {
      await _this.batch.staticReady();
      _instanceGroup.matrixAutoUpdate = false;
    }
  }
  function addHandlers() {
    _this.events.sub(MeshUIL.UPDATE, handleMeshUpdate);
    if (Hydra.LOCAL && UIL.global) {
      _this.events.sub(UILGraphNode.TOGGLE_VISIBILITY, handleToggleVisibility);
      _this.events.sub(InputUIL.UPDATE, handleUILUpdate);
    }
  }
  function handleMeshUpdate({
    key: key,
    prefix: prefix,
    val: val
  }) {
    if (_mesh.instanceMesh && (prefix = prefix.substring(5)) === _mesh.prefix) {
      switch (key) {
        case "position":
          _mesh.instanceMesh.position.fromArray(val);
          break;
        case "rotation":
          _mesh.instanceMesh.rotation.fromArray(val);
          break;
        case "scale":
          _mesh.instanceMesh.scale.fromArray(val);
      }
    }
  }
  function handleToggleVisibility({
    id: id,
    visible: visible
  }) {
    if (_this.batch && id === _mesh.uilGroup.id) {
      _this.batch.group.visible = visible;
    }
  }
  function handleUILUpdate(event) {
    if (_this.batch && event.group === _input && event.key === "visible") {
      _this.batch.group.visible = _input.get("visible");
    }
  }
  this.instanceMultiplier = 1;
  (_config = InputUIL.create("im_" + _input.prefix, _group)).addFile("json", {
    relative: "assets/geometry"
  });
  _config.add("test");
  _config.addToggle("dynamic", false);
  _config.setLabel("Instance");
  if (_input.get("visible") !== false) {
    _this._config = _config;
    (_blankShader = Utils3D.getTestShader()).visible = false;
    (_instanceGroup = new Group()).doNotProject = true;
    _mesh._parent.add(_instanceGroup);
    _mesh._parent.remove(_mesh);
    _mesh.visible = false;
    _mesh.instanceMeshReady = Promise.create();
    _mesh.instanceMeshBeforeReady = Promise.create();
    createInstanceMesh(_config.getFilePath("json"));
    _config.onUpdate = _ => {
      createInstanceMesh(_config.getFilePath("json"));
    };
    addHandlers();
    if (Hydra.LOCAL) {
      initHotReload();
    }
  }
  this.applyToShader = function (shader) {
    _this.batch.applyToShader(shader);
  };
  this.get("frustumCulled", () => _this.batch ? _this.batch.frustumCulled : _frustumCulled);
  this.set("frustumCulled", async b => {
    if (_this.batch) {
      _this.batch.frustumCulled = b;
    }
    _frustumCulled = b;
  });
}, _ => {
  Thread.upload(function parseInstanceMesh({
    url: url
  }, id) {
    get(url).then(data => {
      let bufferList = {};
      let buffers = [];
      if (data.data && data.metadata?.type) {
        bufferList._type = data.metadata.type;
        let jsonData = data.data;
        for (let key in jsonData.attributes) {
          let attrib = jsonData.attributes[key];
          bufferList[key] = new Geometry.TYPED_ARRAYS[attrib.type](attrib.array);
          bufferList[`${key}ItemSize`] = attrib.itemSize;
          buffers.push(bufferList[key].buffer);
        }
      } else {
        bufferList._type = "BufferGeometry";
        for (let key in data) {
          let attrib = data[key];
          bufferList[key] = new Float32Array(attrib.buffer);
          bufferList[`${key}ItemSize`] = attrib.components;
          buffers.push(bufferList[key].buffer);
        }
      }
      resolve(bufferList, id, buffers);
    });
  });
});
Class(function MeshBatch(_input, _config) {
  Inherit(this, Object3D);
  const _this = this;
  var _geom;
  var _shader;
  var _mesh;
  var _firstRender;
  var _shaderKey;
  var _availableIndices;
  var _packedData;
  var _packedTexture;
  var _maxIndices;
  var _static = false;
  var _renderOrder = 0;
  var _objects = [];
  var _offset = [];
  var _quaternion = [];
  var _scale = [];
  var _attributes = {};
  var _uniformToAttrib = [];
  var _uniformNoAttrib = [];
  var _frustumCulled = true;
  var _v1 = new Vector3();
  var _v2 = new Vector3();
  var _q = new Quaternion();
  var _list = new LinkedList();
  async function initFromSceneLayout() {
    let wildcard = _input.get("wildcard");
    if (!wildcard || !wildcard.length) {
      return;
    }
    let groupName = wildcard.split("|")[0];
    let group = await _this.parent.getLayer(groupName);
    await _this.wait(group.children, "length");
    let children = [...group.children];
    children.sort((a, b) => a.renderOrder - b.renderOrder);
    children.forEach(mesh => _this.add(mesh));
    if (wildcard.includes("static")) {
      _this.static = true;
    }
    _this.group.renderOrder = children[0].renderOrder;
    group.add(_this.group);
  }
  function updateShader(shader, castShadow) {
    let prefetchCode = Shaders.getShader(shader.vsName + ".vs");
    shader.customCompile = `${shader.vsName}|${shader.fsName}|instance`;
    shader.castShadow = castShadow;
    shader.resetProgram();
    let cached = MeshBatch.shaders[`${shader.vsName}|${shader.fsName}`];
    if (cached) {
      shader.fragmentShader = shader.restoreFS = cached.fragment;
      shader.vertexShader = shader.restoreVS = cached.vertex;
      return;
    }
    let vsSplit = shader.vertexShader.split("__ACTIVE_THEORY_LIGHTS__");
    let fsSplit = shader.fragmentShader.split("__ACTIVE_THEORY_LIGHTS__");
    if (!vsSplit[1].includes("vec3 pos = position;") && !vsSplit[1].includes("pos = pos;") && !shader.vertexShader.includes("vec3 transformPosition")) {
      throw `Shader ${shader.vsName} needs to have "vec3 pos = position;" in order for batching to work`;
    }
    let definitions = [];
    vsSplit[1].split("\n").forEach(line => {
      if (line.includes("uniform")) {
        if (line.includes("sampler2D")) {
          return;
        }
        let data = line.split(" ");
        let uni = data[2].replace(";", "");
        if (function uniformToAttrib(key) {
          key = key.trim();
          for (let index = 0; index < _uniformToAttrib.length; index++) {
            let val = _uniformToAttrib[index];
            if (key.includes(val) || val.includes(key)) {
              return !_uniformNoAttrib.includes(key);
            }
          }
          return false;
        }(uni)) {
          definitions.push(`${uni} = a_${data[2]}`);
          vsSplit[1] = vsSplit[1].replace(line, `attribute ${data[1]} a_${data[2]}\nvarying ${data[1]} ${data[2]}`);
          fsSplit[1] = fsSplit[1].replace(line, `varying ${data[1]} ${data[2]}`);
        }
      }
    });
    vsSplit[1] = vsSplit[1].replace(/vec3 pos = position;/g, "vec3 pos = transformPosition(position, offset, scale, orientation);");
    vsSplit[1] = vsSplit[1].replace(/pos = pos;/g, "pos = transformPosition(pos, offset, scale, orientation);");
    vsSplit[1] = vsSplit[1].replace(/vNormal = normalMatrix \* normal;/g, "vNormal = normalMatrix * transformNormal(normal, orientation);");
    vsSplit[1] = vsSplit[1].replace(/vWorldNormal = transpose(inverse(mat3(modelMatrix))) \* normal;/g, "vWorldNormal = transpose(inverse(mat3(modelMatrix))) * transformNormal(normal, orientation);");
    vsSplit[1] = vsSplit[1].replace(/vec3 transformedNormal = normal;/g, "vec3 transformedNormal = transformNormal(normal, orientation);");
    let main = vsSplit[1].split("main() {");
    main[1] = "\n" + definitions.join("\n") + main[1];
    vsSplit[1] = main.join("main() {");
    vsSplit[0] += "#define INSTANCED 1\n";
    fsSplit[0] += "#define INSTANCED 1\n";
    if (!prefetchCode || !prefetchCode.includes("attribute vec3 offset")) {
      vsSplit[0] += "\n";
      vsSplit[0] += "attribute float instance;\n";
      vsSplit[0] += "attribute vec3 offset;\n";
      vsSplit[0] += "attribute vec3 scale;\n";
      vsSplit[0] += "attribute vec4 orientation;\n";
    }
    if (!shader.vertexShader.includes("vec3 transformPosition")) {
      vsSplit[0] += Shaders.getShader("instance.vs") + "\n";
    }
    if (_packedData) {
      vsSplit[0] += "\n            attribute float batchIndex;\n            uniform vec3 uPackedInfo;\n            uniform sampler2D tPackedTexture;\n            vec2 getPackedUV(float index, float offset) {\n                float pixel = (index*uPackedInfo.x) + offset;\n            \n                float size = uPackedInfo.y;\n                float p0 = pixel / size;\n                float y = floor(p0);\n                float x = p0 - y;\n            \n                vec2 uv = vec2(0.0);\n                uv.x = x;\n                uv.y = y / size;\n                return uv;\n            }\n            \n            vec4 getPackedData(float offset) {\n                return texture2D(tPackedTexture, getPackedUV(batchIndex, offset));\n            }\n            ";
    }
    vsSplit = vsSplit.join("__ACTIVE_THEORY_LIGHTS__");
    fsSplit = fsSplit.join("__ACTIVE_THEORY_LIGHTS__");
    shader.vertexShader = shader.restoreVS = vsSplit;
    shader.fragmentShader = shader.restoreFS = fsSplit;
    _shaderKey = `${shader.vsName}|${shader.fsName}`;
    MeshBatch.shaders[_shaderKey] = {
      fragment: shader.fragmentShader,
      vertex: shader.vertexShader
    };
  }
  function modifyGeometry(dir) {
    if (!_geom || !_geom.attributes || !_geom.attributes.offset) {
      return;
    }
    let count = _geom.attributes.offset.count + dir;
    _offset = new Float32Array(count * 3);
    _scale = new Float32Array(count * 3);
    _quaternion = new Float32Array(count * 4);
    _geom.attributes.offset.setArray(new Float32Array(count * 3));
    _geom.attributes.scale.setArray(new Float32Array(count * 3));
    _geom.attributes.orientation.setArray(new Float32Array(count * 4));
    for (let key in _attributes) {
      let components = _geom.attributes[key].itemSize;
      _attributes[key] = new Float32Array(count * components);
      _geom.attributes[key].setArray(new Float32Array(count * components));
    }
    _geom.maxInstancedCount = _objects.length;
    loop();
  }
  function dirty(a, b) {
    for (let index = a.length - 1; index > -1; index--) {
      if (a[index] != b[index]) {
        return true;
      }
    }
    return false;
  }
  function prepareMesh(mesh, i) {
    let pos = _v1;
    let scale = _v2;
    let quaternion = _q;
    if (_config.worldCoords) {
      try {
        if (_config.parent > 0) {
          switch (_config.parent) {
            case 1:
              pos.copy(mesh._parent.position);
              scale.copy(mesh._parent.scale);
              quaternion.copy(mesh._parent.quaternion);
              break;
            case 2:
              pos.copy(mesh._parent._parent.position);
              scale.copy(mesh._parent._parent.scale);
              quaternion.copy(mesh._parent._parent.quaternion);
          }
        } else if (_config.addParentPosition) {
          pos.copy(mesh.position).add(mesh._parent.position);
          if (_config.addParentPosition == 2) {
            pos.add(mesh._parent._parent.position);
          }
          scale.copy(mesh.scale);
          quaternion.copy(mesh.quaternion);
        } else {
          pos.copy(mesh.getWorldPosition());
          scale.copy(mesh.getWorldScale());
          quaternion.copy(mesh.getWorldQuaternion());
        }
        if (!_config.bypassVisibilityCheck && !mesh.determineVisible()) {
          scale.x = scale.y = scale.z = 0;
        }
      } catch (error) {
        pos.copy(mesh.position);
        scale.copy(mesh.scale);
        quaternion.copy(mesh.quaternion);
      }
    } else {
      pos.copy(mesh.position);
      scale.copy(mesh.scale);
      quaternion.copy(mesh.quaternion);
      if (_config.visibilityCheck && !mesh.determineVisible()) {
        scale.setScalar(0);
      }
    }
    if (mesh.batchOffsetPos) {
      pos.add(mesh.batchOffsetPos);
    }
    let i3 = i * 3;
    let i4 = i * 4;
    _offset[i3 + 0] = pos.x;
    _offset[i3 + 1] = pos.y;
    _offset[i3 + 2] = pos.z;
    _scale[i3 + 0] = scale.x;
    _scale[i3 + 1] = scale.y;
    _scale[i3 + 2] = scale.z;
    _quaternion[i4 + 0] = quaternion.x;
    _quaternion[i4 + 1] = quaternion.y;
    _quaternion[i4 + 2] = quaternion.z;
    _quaternion[i4 + 3] = quaternion.w;
    if (mesh.attributes) {
      for (let key in mesh.attributes) {
        let attr = mesh.attributes[key];
        let value = attr.value === undefined ? attr : attr.value;
        if (value instanceof Color) {
          _attributes[key][i * 3 + 0] = value.r;
          _attributes[key][i * 3 + 1] = value.g;
          _attributes[key][i * 3 + 2] = value.b;
        } else if (value instanceof Vector3) {
          _attributes[key][i * 3 + 0] = value.x;
          _attributes[key][i * 3 + 1] = value.y;
          _attributes[key][i * 3 + 2] = value.z;
        } else if (value instanceof Vector4 || value instanceof Quaternion) {
          _attributes[key][i * 4 + 0] = value.x;
          _attributes[key][i * 4 + 1] = value.y;
          _attributes[key][i * 4 + 2] = value.z;
          _attributes[key][i * 4 + 3] = value.w;
        } else if (value instanceof Vector2) {
          _attributes[key][i * 2 + 0] = value.x;
          _attributes[key][i * 2 + 1] = value.y;
        } else {
          _attributes[key][i] = value;
        }
      }
    }
    if (_packedTexture) {
      let batchIndex = mesh.batchIndex;
      let stride = _packedTexture.keys * 4;
      for (let key in _packedData) {
        let offset = _packedData[key] * 4;
        let value = mesh.packedData[key].value;
        let index = batchIndex * stride + offset;
        let r = g = b = a = 1;
        if (value instanceof Color) {
          r = value.r;
          g = value.g;
          b = value.b;
        } else if (value instanceof Vector3) {
          r = value.x;
          g = value.y;
          b = value.z;
        } else if (value instanceof Vector4 || value instanceof Quaternion) {
          r = value.x;
          g = value.y;
          b = value.z;
          a = value.w;
        } else if (value instanceof Vector2) {
          r = value.x;
          g = value.y;
        } else {
          r = value;
        }
        _packedTexture.data[index + 0] = r;
        _packedTexture.data[index + 1] = g;
        _packedTexture.data[index + 2] = b;
        _packedTexture.data[index + 3] = a;
      }
      _packedTexture.needsUpdate = true;
    }
  }
  function updateBuffers() {
    if (_mesh) {
      if (dirty(_quaternion, _geom.attributes.orientation.array)) {
        _geom.attributes.orientation.array.set(_quaternion);
        _geom.attributes.orientation.needsUpdate = true;
      }
      if (dirty(_offset, _geom.attributes.offset.array)) {
        _geom.attributes.offset.array.set(_offset);
        _geom.attributes.offset.needsUpdate = true;
      }
      if (dirty(_scale, _geom.attributes.scale.array)) {
        _geom.attributes.scale.array.set(_scale);
        _geom.attributes.scale.needsUpdate = true;
      }
      for (let key in _attributes) {
        if (dirty(_attributes[key], _geom.attributes[key].array)) {
          _geom.attributes[key].array.set(_attributes[key]);
          _geom.attributes[key].needsUpdate = true;
        }
      }
    } else {
      (function initMesh() {
        _geom.addAttribute("offset", new GeometryAttribute(new Float32Array(_offset), 3, 1, _this.useDynamic));
        _geom.addAttribute("scale", new GeometryAttribute(new Float32Array(_scale), 3, 1, _this.useDynamic));
        _geom.addAttribute("orientation", new GeometryAttribute(new Float32Array(_quaternion), 4, 1, _this.useDynamic));
        if (_frustumCulled) {
          let box = new Box3();
          _objects.forEach(mesh => box.expandByObject(mesh, true));
          _geom.boundingBox = box;
          _geom.boundingSphere = box.getBoundingSphere();
        }
        _mesh = _this.usePoints ? new Points(_geom, _shader) : new Mesh(_geom, _shader);
        if (_shader.castShadow || _this.castShadow) {
          defer(_ => _mesh.castShadow = true);
        }
        _mesh.asyncPromise = _this.group.asyncPromise;
        _this.group.asyncPromise.resolve();
        _this.mesh = _mesh;
        _this.shader = _mesh.shader;
        _this.mesh.isMeshBatch = true;
        _this.group.add(_mesh);
        _mesh.frustumCulled = _frustumCulled;
        if (_renderOrder) {
          _mesh.renderOrder = _renderOrder;
        }
        _offset = new Float32Array(_offset);
        _quaternion = new Float32Array(_quaternion);
        _scale = new Float32Array(_scale);
        for (let key in _attributes) {
          _attributes[key] = new Float32Array(_attributes[key]);
          let components = 1;
          let attr = _objects[0].attributes[key];
          let value = attr.value || attr;
          if (value instanceof Vector3) {
            components = 3;
          } else if (value instanceof Vector4 || value instanceof Quaternion) {
            components = 4;
          } else if (value instanceof Color) {
            components = 3;
          } else if (value instanceof Vector2) {
            components = 2;
          }
          _geom.addAttribute(key, new GeometryAttribute(new Float32Array(_attributes[key]), components, 1, _this.useDynamic));
        }
        if (_this.onMeshCreated) {
          _this.onMeshCreated(_mesh);
        }
      })();
    }
  }
  async function initializeStatic() {
    let wasVisible = _this.group.determineVisible();
    await (_ => {
      let promise = Promise.create();
      let mesh = _list.start();
      let i = 0;
      let worker = new Render.Worker(_ => {
        mesh.updateMatrixWorld(true);
        prepareMesh(mesh, i);
        i++;
        mesh = _list.next();
        if (!mesh) {
          worker.stop();
          promise.resolve();
        }
      }, 1);
      return promise;
    })();
    updateBuffers();
    if (wasVisible) {
      if (_frustumCulled) {
        let box = new Box3();
        _objects.forEach(mesh => box.expandByObject(mesh, true));
        _geom.boundingBox = box;
        _geom.boundingSphere = box.getBoundingSphere();
      }
      _this.flag("isStaticReady", true);
    } else {
      await _this.wait(() => _this.group.determineVisible());
      if (_static) {
        initializeStatic();
      }
    }
  }
  function loop() {
    if (_static) {
      _this.stopRender(loop, RenderManager.AFTER_LOOPS);
    }
    let first = !_firstRender;
    _firstRender = true;
    let i = 0;
    let mesh = _list.start();
    while (mesh) {
      if (mesh.batchNeedsUpdate !== false || first) {
        if (first) {
          mesh.updateMatrixWorld(true);
        }
        prepareMesh(mesh, i);
      }
      mesh = _list.next();
      i++;
    }
    updateBuffers();
  }
  function firstLoop() {
    if (!_static) {
      _this.startRender(loop, RenderManager.AFTER_LOOPS);
    }
    loop();
  }
  _this.usePoints = false;
  _this.useDynamic = false;
  (function () {
    if (!(_input instanceof InputUILConfig)) {
      _config = _input;
      _input = null;
    }
    _config = _config || {};
    if (_input) {
      _this.parent.ready(true).then(initFromSceneLayout);
    }
    _this.group.asyncPromise = Promise.create();
    if (Hydra.LOCAL) {
      let warning = setTimeout(() => {
        console.log("Problem loading instance", _this?.parent?._config?.getFilePath?.("json"));
      }, 5000);
      _this.group.asyncPromise.then(() => {
        clearTimeout(warning);
      });
    }
    if (Hydra.LOCAL) {
      (function initHotReload() {
        _this.events.sub(ShaderUIL.SHADER_UPDATE, ({
          shader: shader
        }) => {
          if (_shader && _shader.vsName && shader.includes(_shader.vsName)) {
            let newShader = new Shader(_shader.vsName, _shader.fsName);
            delete MeshBatch.shaders[`${_shader.vsName}|${_shader.fsName}`];
            updateShader(newShader);
            Shader.renderer.hotReloadClearProgram(_shader.vsName);
            newShader.upload(_mesh, _geom);
            _shader._gl &&= newShader._gl;
            _shader._gpu &&= newShader._gpu;
            _shader._metal &&= newShader._metal;
          }
        });
      })();
    }
  })();
  this.add = function (mesh) {
    _objects.push(mesh);
    _list.push(mesh);
    mesh.uploadIgnore = true;
    mesh.batch = _this;
    if (_availableIndices && !mesh.batchIndex) {
      mesh.batchIndex = _availableIndices.shift();
      mesh.attributes ||= {};
      mesh.attributes.batchIndex = {
        value: mesh.batchIndex
      };
    }
    let shader = mesh.shader;
    for (let key in shader.uniforms) {
      let uniform = shader.uniforms[key];
      if (uniform.value instanceof Color || uniform.value instanceof Vector2 || uniform.value instanceof Vector3 || uniform.value instanceof Vector4 || uniform.value instanceof Quaternion || typeof uniform.value == "number") {
        if (uniform.batchUnique || _config.batchUnique) {
          _uniformToAttrib.push(key);
          mesh.attributes ||= {};
          mesh.attributes["a_" + key] = uniform;
        } else {
          if (!_uniformNoAttrib.includes(key)) {
            _uniformNoAttrib.push(key);
          }
          if (uniform.packedIndex !== undefined) {
            _packedData ||= {};
            if (!_availableIndices) {
              throw "Can't use packedData without first setting .maxIndices";
            }
            _packedData[key] ||= uniform.packedIndex;
            mesh.packedData ||= {};
            mesh.packedData[key] = uniform;
          }
        }
      }
    }
    if (!_geom) {
      (function initGeometry(mesh) {
        _geom = new Geometry().instanceFrom(mesh.geometry);
        _this.geom = _geom;
        if (!_shader) {
          (_shader = mesh.shader.clone()).debug = true;
          if (!_this.usePoints) {
            mesh.shader.replicateUniformsTo(_shader);
          }
          if (_packedData) {
            let total = Object.keys(_packedData).length;
            let pixels = Math.sqrt(_maxIndices * total);
            let size = Math.pow(2, Math.ceil(Math.log(pixels) / Math.log(2)));
            (_packedTexture = new DataTexture(new Float32Array(size * size * 4), size, size, Texture.RGBAFormat, Texture.FLOAT)).keys = total;
            _shader.addUniforms({
              tPackedTexture: {
                value: _packedTexture
              },
              uPackedInfo: {
                value: new Vector3(total, size, _maxIndices)
              }
            });
          }
          updateShader(_shader, mesh.castShadow);
        }
        if (mesh.attributes) {
          for (let key in mesh.attributes) {
            _attributes[key] = [];
          }
        }
        if (_static) {
          defer(initializeStatic);
        }
      })(mesh);
    }
    if (_mesh) {
      modifyGeometry(1);
      if (_static) {
        console.error("Don't add more meshes to a static MeshBatch");
      }
    }
    mesh.shader.neverRender = true;
    if (!_static) {
      RenderManager.scheduleOne(firstLoop, RenderManager.AFTER_LOOPS);
    }
  };
  this.remove = function (mesh) {
    if (_objects.includes(mesh)) {
      _objects.remove(mesh);
      _list.remove(mesh);
      if (mesh.batchIndex > -1 && !mesh.persistBatchIndex) {
        _availableIndices.push(mesh.batchIndex);
        _availableIndices.sort((a, b) => a - b);
      }
      modifyGeometry(-1);
    }
  };
  this.onDestroy = function () {
    if (_this.mesh && _this.mesh.destroy) {
      _this.mesh.destroy();
    }
    delete MeshBatch.shaders[_shaderKey];
  };
  this.loadFromFile = async function (shader, geomFile, instanceFile) {
    if (!geomFile.includes("assets/geometry")) {
      geomFile = "assets/geometry/" + geomFile;
    }
    if (!geomFile.includes(".json")) {
      geomFile += ".json";
    }
    if (!instanceFile.includes("assets/geometry")) {
      instanceFile = "assets/geometry/" + instanceFile;
    }
    if (!instanceFile.includes(".json")) {
      instanceFile += ".json";
    }
    let [geom, data] = await Promise.all([GeomThread.loadGeometry(Assets.getPath(geomFile)), get(Assets.getPath(instanceFile))]);
    let array = [];
    let count = data.offset.buffer.length / 3;
    for (let index = 0; index < count; index++) {
      let mesh = new Mesh(geom, shader);
      mesh.position.fromArray(data.offset.buffer, index * 3);
      mesh.scale.fromArray(data.scale.buffer, index * 3);
      mesh.quaternion.fromArray(data.orientation.buffer, index * 4);
      array.push(mesh);
      _this.add(mesh);
    }
    await _this.ready();
    return array;
  };
  this.ready = function () {
    return _this.wait("mesh");
  };
  this.staticReady = function () {
    if (_static) {
      return _this.wait("isStaticReady");
    }
  };
  this.getMeshByIndex = function (index) {
    return _objects[index];
  };
  this.getMeshCount = function () {
    return _objects.length;
  };
  this.get("static", () => _static);
  this.set("static", b => {
    if (!!b !== _static) {
      _static = !!b;
      if (_objects.length) {
        if (_static) {
          console.warn("For better initialization performance, set meshBatch.static before adding any meshes");
        }
        _this.stopRender(loop, RenderManager.AFTER_LOOPS);
        RenderManager.scheduleOne(firstLoop, RenderManager.AFTER_LOOPS);
      }
    }
  });
  this.set("maxIndices", value => {
    _maxIndices = value;
    if (!(_availableIndices = _config.availableIndices || []).length) {
      for (let index = 0; index < value; index++) {
        _availableIndices[index] = index;
      }
    }
  });
  this.get("attributes", _ => _attributes);
  this.get("maxIndices", _ => _maxIndices);
  this.set("renderOrder", v => {
    _renderOrder = v;
    if (_mesh) {
      _mesh.renderOrder = v;
    }
  });
  this.get("renderOrder", _ => _renderOrder);
  this.set("frustumCulled", b => {
    _frustumCulled = b;
    if (_mesh) {
      _mesh.frustumCulled = b;
    }
  });
  this.applyToShader = function (shader, castShadow = shader.mesh?.castShadow ?? false) {
    updateShader(shader, castShadow);
  };
  this.upload = async function () {
    await _this.ready();
    _mesh.upload();
  };
}, _ => {
  MeshBatch.shaders = {};
});
Class(function MeshMerge(_input, _dynamic) {
  Inherit(this, Object3D);
  const _this = this;
  var _mesh;
  var _geom;
  var _texture;
  var _shaderKey;
  var _meshes = [];
  var _pending = [];
  var _index = 0;
  function initDynamic() {
    let array = new Float32Array(1024);
    (_texture = new DataTexture(array, 16, 16, Texture.RGBAFormat, Texture.FLOAT)).dynamic = true;
    _texture.promise = Promise.resolve();
    (function updateShader(shader) {
      shader.customCompile = `${shader.vsName}|${shader.fsName}|dynamicMerge`;
      shader.addUniforms({
        tDynamicMerge: {
          value: _texture
        }
      });
      let cached = MeshMerge.shaders[`${shader.vsName}|${shader.fsName}`];
      if (cached) {
        shader.fragmentShader = cached.fragment;
        return shader.resetProgram();
      }
      shader.resetProgram();
      let vsSplit = shader.vertexShader.split("__ACTIVE_THEORY_LIGHTS__");
      if (!vsSplit[1].includes("vec3 pos = position;")) {
        throw `Shader ${shader.vsName} needs to have "vec3 pos = position;" in order for dynamic merging to work`;
      }
      vsSplit[0] += "attribute float mIndex;\n";
      vsSplit[0] += "uniform sampler2D tDynamicMerge;\n";
      vsSplit[0] += "vec3 offset;\n";
      vsSplit[0] += "vec3 scale;\n";
      vsSplit[0] += "vec4 orientation;\n";
      if (!shader.vertexShader.includes("vec3 transformPosition")) {
        vsSplit[0] += Shaders.getShader("instance.vs") + "\n";
      }
      vsSplit[0] += "\n        vec2 getDMUV(float index, float offset) {\n            float pixel = (index*3.0) + offset;\n        \n            float size = 16.0;\n            float p0 = pixel / size;\n            float y = floor(p0);\n            float x = p0 - y;\n        \n            vec2 uv = vec2(0.0);\n            uv.x = x;\n            uv.y = y / size;\n            return uv;\n        }\n        \n";
      vsSplit[1] = vsSplit[1].replace(/vec3 pos = position;/g, "vec3 pos = transformPosition(position, offset, scale, orientation);");
      vsSplit[1] = vsSplit[1].replace(/vNormal = normalMatrix \* normal;/g, "vNormal = normalMatrix * transformNormal(normal, orientation);");
      vsSplit[1] = vsSplit[1].replace(/vec3 transformedNormal = normal;/g, "vec3 transformedNormal = transformNormal(normal, orientation);");
      let oso = "\n        offset = texture2D(tDynamicMerge, getDMUV(mIndex, 0.0)).xyz;\n        scale = texture2D(tDynamicMerge, getDMUV(mIndex, 1.0)).xyz;\n        orientation = texture2D(tDynamicMerge, getDMUV(mIndex, 2.0));\n        ";
      let main = vsSplit[1].split("main() {");
      main[1] = "\n" + oso + main[1];
      vsSplit[1] = main.join("main() {");
      vsSplit = vsSplit.join("__ACTIVE_THEORY_LIGHTS__");
      shader.vertexShader = vsSplit;
      _shaderKey = `${shader.vsName}|${shader.fsName}`;
      MeshMerge.shaders[_shaderKey] = {
        vertex: shader.vertexShader
      };
    })(_mesh.shader);
    let loop = _ => {
      for (let index = _meshes.length - 1; index > -1; index--) {
        let mesh = _meshes[index];
        let index = mesh.mergeIndex;
        array[index * 12 + 0] = mesh.position.x;
        array[index * 12 + 1] = mesh.position.y;
        array[index * 12 + 2] = mesh.position.z;
        array[index * 12 + 3] = 1;
        array[index * 12 + 4] = mesh.scale.x;
        array[index * 12 + 5] = mesh.scale.y;
        array[index * 12 + 6] = mesh.scale.z;
        array[index * 12 + 7] = 1;
        array[index * 12 + 8] = mesh.quaternion.x;
        array[index * 12 + 9] = mesh.quaternion.y;
        array[index * 12 + 10] = mesh.quaternion.z;
        array[index * 12 + 11] = mesh.quaternion.w;
      }
    };
    defer(loop);
    _this.startRender(loop);
  }
  function completeMerge() {
    _mesh.geometry = _geom;
    _mesh.asyncPromise.resolve();
    if (_this.onMeshCreated) {
      _this.onMeshCreated(_mesh);
    }
    _this.mesh = _mesh;
  }
  async function initFromSceneLayout() {
    let wildcard = _input.get("wildcard");
    if (!wildcard || !wildcard.length) {
      return;
    }
    let [groupName, dynamic] = wildcard.split("|");
    await _this.parent.loadedAllLayers();
    let group = await _this.parent.getLayer(groupName);
    _dynamic = dynamic == "dynamic";
    let children = [...group.children];
    children.sort((a, b) => a.renderOrder - b.renderOrder);
    children.forEach(mesh => _this.add(mesh));
    group.add(_this.group);
    MeshMerge.cache[_input.prefix] ||= Promise.create();
  }
  (function () {
    if (typeof _input == "object") {
      if (_input.get("visible") === false) {
        return;
      }
      _this.parent.ready().then(initFromSceneLayout);
    } else if (typeof _input == "boolean") {
      _dynamic = _input;
    }
  })();
  this.onDestroy = function () {
    _mesh.destroy();
    delete MeshBatch.shaders[_shaderKey];
  };
  this.ready = function () {
    return _this.wait("mesh");
  };
  this.add = function (mesh) {
    mesh.uploadIgnore = true;
    if (!mesh.visible) {
      return;
    }
    mesh.merge = _this;
    mesh.updateMatrixWorld(true);
    if (!_mesh) {
      (async function initMesh(mesh) {
        (_mesh = new Mesh(World.QUAD, mesh.shader)).asyncPromise = Promise.create();
        _this.group.add(_mesh);
        if (_input?.get) {
          _mesh.castShadow = _input.get("castShadow");
          _mesh.shader.receiveShadow = _input.get("receiveShadow");
        }
        if (_dynamic) {
          initDynamic();
        }
        if (_input?.prefix) {
          let cached = MeshMerge.cache[_input.prefix];
          if (cached) {
            _geom = await cached;
            completeMerge();
            return;
          }
        }
        await defer();
        let data = await Promise.all(_pending);
        let buffers = [];
        data.forEach(obj => {
          for (let key in obj) {
            if (obj[key].buffer) {
              buffers.push(obj[key].buffer);
            }
          }
        });
        let merged = await Thread.shared().meshMergeComplete({
          data: data
        }, buffers);
        _geom = new Geometry();
        for (let key in merged) {
          if (key !== "components") {
            _geom.addAttribute(key, new GeometryAttribute(merged[key], merged.components[key]));
          }
        }
        if (merged.indexBuffer) {
          _geom.index = merged.indexBuffer;
        }
        if (_input?.prefix) {
          MeshMerge.cache[_input.prefix].resolve(_geom);
        }
        completeMerge();
      })(mesh);
    }
    if (_input?.prefix) {
      if (MeshMerge.cache[_input.prefix]) {
        mesh.visible = false;
        _meshes.push(mesh);
        mesh.mergeIndex = _index++;
        return;
      }
    }
    let geom = mesh.geometry;
    if (mesh.attributes) {
      for (let key in mesh.attributes) {
        let attr = mesh.attributes[key];
        if (attr instanceof Vector4) {
          attr.isVector4 = true;
        }
        if (attr instanceof Vector3) {
          attr.isVector3 = true;
        }
        if (attr instanceof Vector2) {
          attr.isVector2 = true;
        }
        if (attr instanceof Color) {
          attr.isColor = true;
        }
      }
    }
    let data = {};
    let components = {};
    let buffers = [];
    for (let key in geom.attributes) {
      data[key] = new Float32Array(geom.attributes[key].array);
      buffers.push(data[key].buffer);
      components[key] = geom.attributes[key].itemSize;
    }
    if (geom.index) {
      data.indexBuffer = new Uint32Array(geom.index);
      buffers.push(data.indexBuffer.buffer);
    }
    data.attributes = mesh.attributes;
    data.components = components;
    data.matrix = _input == "world" ? mesh.matrixWorld.elements : mesh.matrix.elements;
    if (_dynamic) {
      data.matrix = null;
    }
    data.dynamic = _dynamic;
    data.index = mesh.mergeIndex = _index++;
    mesh.visible = false;
    _meshes.push(mesh);
    _pending.push(Thread.shared().meshMergeTransform(data, buffers));
  };
  this.onDestroy = function () {
    if (_input?.prefix) {
      delete MeshMerge.cache[_input.prefix];
    }
  };
}, _ => {
  Thread.upload(function meshMergeTransform(event, id) {
    let geom = new Geometry();
    for (let key in event) {
      if (!key.includes(["components", "matrix"]) && event[key] instanceof Float32Array) {
        geom.addAttribute(key, new GeometryAttribute(event[key], event.components[key]));
      }
    }
    if (event.indexBuffer) {
      geom.index = event.indexBuffer;
    }
    if (event.attributes) {
      for (let key in event.attributes) {
        let components = 1;
        let attr = event.attributes[key];
        if (attr.isVector4) {
          components = 4;
        } else if (attr.isVector3 || attr.isColor) {
          components = 3;
        } else if (attr.isVector2) {
          components = 2;
        }
        let buffer = new Float32Array(geom.attributes.position.count * components);
        let step = buffer.length / components;
        for (let index = 0; index < step; index++) {
          if (components == 4) {
            buffer[index * 4 + 0] = attr.x;
            buffer[index * 4 + 1] = attr.y;
            buffer[index * 4 + 2] = attr.z;
            buffer[index * 4 + 3] = attr.w;
          } else if (components == 3) {
            buffer[index * 3 + 0] = attr.x || attr.r || 0;
            buffer[index * 3 + 1] = attr.y || attr.g || 0;
            buffer[index * 3 + 2] = attr.z || attr.b || 0;
          } else if (components == 2) {
            buffer[index * 2 + 0] = attr.x;
            buffer[index * 2 + 1] = attr.y;
          } else {
            buffer[index] = attr;
          }
        }
        geom.addAttribute(key, new GeometryAttribute(buffer, components));
      }
    }
    if (event.matrix) {
      geom.applyMatrix(new Matrix4().fromArray(event.matrix));
    }
    let indexBuffer = new Float32Array(geom.attributes.position.count);
    for (let index = 0; index < indexBuffer.length; index++) {
      indexBuffer[index] = event.index;
    }
    geom.addAttribute("mIndex", new GeometryAttribute(indexBuffer, 1));
    let data = {};
    let buffers = [];
    let components = {};
    for (let key in geom.attributes) {
      data[key] = geom.attributes[key].array;
      components[key] = geom.attributes[key].itemSize;
      buffers.push(data[key].buffer);
    }
    if (geom.index) {
      data.indexBuffer = geom.index;
      buffers.push(data.indexBuffer.buffer);
    }
    data.components = components;
    resolve(data, id, buffers);
  });
  Thread.upload(function meshMergeComplete({
    data: data
  }, id) {
    let _geom;
    data.forEach(data => {
      let geom = new Geometry();
      for (let key in data) {
        if (key != "components") {
          if (key == "indexBuffer") {
            geom.index = data[key];
          } else {
            geom.addAttribute(key, new GeometryAttribute(data[key], data.components[key]));
          }
        }
      }
      if (_geom) {
        _geom.merge(geom);
      } else {
        _geom = geom;
      }
    });
    let result = {};
    let components = {};
    let buffers = [];
    for (let key in _geom.attributes) {
      result[key] = _geom.attributes[key].array;
      components[key] = _geom.attributes[key].itemSize;
      buffers.push(result[key].buffer);
    }
    if (_geom.index) {
      result.indexBuffer = _geom.index;
      buffers.push(result.indexBuffer.buffer);
    }
    result.components = components;
    resolve(result, id, buffers);
  });
  MeshMerge.shaders = {};
  MeshMerge.cache = {};
});
Class(function OptimizationProfiler() {
  Inherit(this, Component);
  const _this = this;
  var _shaders;
  var _count;
  var _gradientStops;
  var _color;
  function getGradientColor(alpha, ease = "Sine") {
    (function initGradientColors() {
      _gradientStops ||= [new Color("#28c913"), new Color("#ffde0a"), new Color("#ff0000")];
      _color ||= new Color();
    })();
    let lastIndex = _gradientStops.length - 1;
    let index = Math.clamp(alpha) * lastIndex;
    if (index >= lastIndex) {
      return _color.copy(_gradientStops[lastIndex]);
    }
    let stop0 = Math.floor(index);
    alpha = TweenManager.Interpolation[ease].InOut(Math.fract(index));
    return _color.copy(_gradientStops[stop0]).lerp(_gradientStops[stop0 + 1], alpha, false);
  }
  function getGradientHexString(alpha, ease) {
    return getGradientColor(alpha, ease).getHexString();
  }
  this.active = Utils.query("optimizationProfiler") || location.hash?.includes("optimizationProfiler");
  if (_this.active) {
    _shaders = [];
    _count = Number(String(Utils.query("optimizationProfiler")) || location.hash.split("optimizationProfiler=")[1]?.split("&")[0]);
    if (isNaN(_count)) {
      _count = null;
    }
  }
  this.setupShader = function (shader) {
    shader.addUniforms({
      texDimensions: {
        value: 0
      },
      texelsPerMeter: {
        value: _count
      }
    });
    const parse = _ => {
      for (let key in shader.uniforms) {
        let value = shader.uniforms?.[key]?.value;
        if (value instanceof Texture) {
          if (!value.data) {
            if (value.dimensions) {
              shader.uniforms.texDimensions.value = Math.max(shader.uniforms.texDimensions.value, Math.max(value.dimensions.width, value.dimensions.height));
            } else {
              value.promise?.then(parse);
            }
          }
        }
      }
    };
    _shaders.push(shader);
    parse();
  };
  this.override = function (shader, vsCode, fsCode) {
    let vs = vsCode;
    let fs = fsCode;
    let enabled = !!_count;
    let mesh = shader?.mesh;
    enabled = enabled && mesh instanceof Mesh;
    enabled = enabled && mesh.geometry !== World.QUAD;
    enabled = enabled && fsCode.includes("vUv");
    if (enabled) {
      try {
        (function () {
          vs = vs.slice(0, -(vs.length - vs.lastIndexOf("}")));
          vs += `vDensityPos = ${vs.includes("vec3 pos ") ? "pos" : "position"};\n`;
          vs += "}";
          let split = vs.split("void main");
          split[0] += "\n        out vec3 vDensityPos;\n        ";
          vs = split.join("void main");
        })();
        (function () {
          fs = fs.slice(0, -(fs.length - fs.lastIndexOf("}")));
          fs += "FragColor = vec4(getDensityColor(), 1.0);\n";
          fs += "}";
          let split = fs.split("void main");
          split[0] += "\n        #define TEXEL_DENSITY_EPSILON 10e-10\n        uniform float texDimensions;\n        uniform float texelsPerMeter;\n        in vec3 vDensityPos;\n \nfloat MipLevel(vec2 uv)\n{\n  vec2 dx = dFdx(uv);\n  vec2 dy = dFdy(uv);\n  float d = max( dot(dx, dx), dot(dy, dy) );\n \n  float maxRange = pow(2., (10.0 - 1.) * 2.);\n  d = clamp(d, 1., maxRange);\n \n  float mipLevel = 0.5 * log2(d);\n  return floor(mipLevel);\n}\n\nvec3 getDensityColor() {\n    vec2 uv = vUv.xy;\n    \n    float texWidth = texDimensions;\n    float texHeight = texDimensions;\n\n    vec2 ddxUV  = dFdx(uv * texWidth  / texelsPerMeter);\n    vec2 ddyUV  = dFdy(uv * texHeight / texelsPerMeter);\n    vec3 ddxPos = dFdx(vDensityPos);\n    vec3 ddyPos = dFdy(vDensityPos);\n\t\n\t// NOTE(jserrano): check LOD ?\n\t//float mipLevel = MipLevel(uv * texDimensions);\n    //float mipSize  = pow(2., mipLevel);\n    \n    //ddxUV /= mipSize;\n    //ddyUV /= mipSize;\n\n    float uvArea   = length( cross(vec3(ddxUV,0), vec3(ddyUV,0)) );\n    float faceArea = length( cross(ddxPos, ddyPos) );\n\tfloat density  = uvArea / max(10e-10, faceArea);\n    \n    const float lowRatioLimit  = 0.8;\n    const float midRatio       = 1.0;\n    const float highRatioLimit = 1.2;\n    \n    vec3 finalColor = vec3(0);\n    \n\tif (density > lowRatioLimit && density < highRatioLimit)\n\t{\n        vec3 lowDensityColor  = vec3( 1., 1., 1. );\n        vec3 midDensityColor  = vec3( 0., 1., 0. );\n        vec3 highDensityColor = vec3( 0., 0., 0. );\n        \n        vec3 lowColorStep = mix( lowDensityColor, midDensityColor, smoothstep(lowRatioLimit, midRatio, density) );\n        finalColor = mix( lowColorStep, highDensityColor, smoothstep(midRatio, highRatioLimit, density) );\n\t}\n    else if (density > highRatioLimit)\n    {\n        vec3 lowDensityColor  = vec3( 1., 1., 0. );\n        vec3 highDensityColor = vec3( 1., 0., 0. );\n        \n        float ratio = smoothstep(highRatioLimit, 2., density);\n        finalColor = mix( lowDensityColor, highDensityColor, ratio );\n    }\n    else\n    {\n        vec3 lowDensityColor  = vec3( 0., 0., 1. );\n        vec3 highDensityColor = vec3( 0., 1., 1. );\n        \n        float ratio = smoothstep(0., lowRatioLimit, density);\n        finalColor = mix( lowDensityColor, highDensityColor, ratio );\n    }\n\n    return finalColor;\n}\n        ";
          fs = split.join("void main");
        })();
      } catch (error) {
        vs = vsCode;
        fs = fsCode;
      }
    }
    return [vs, fs];
  };
  this.logTextures = function () {
    if (!this.active) {
      console.log("Add optimizationProfiler in the URL!");
      return;
    }
    let map = new Map();
    _shaders?.forEach(shader => {
      if (!shader._gl) {
        return;
      }
      let sceneLayout;
      let uilName = shader.mesh?.uilName;
      if (uilName) {
        let parent = shader.mesh._parent;
        while (parent) {
          if (parent.classRef?.name) {
            sceneLayout = parent.classRef;
            break;
          }
          parent = parent._parent;
        }
      }
      for (let key in shader.uniforms) {
        let value = shader.uniforms?.[key]?.value;
        if (value instanceof Texture && !value.data && value.dimensions) {
          if (!map.has(value)) {
            let size = Math.max(value.dimensions.width, value.dimensions.height);
            map.set(value, {
              sceneLayouts: {},
              shaders: {},
              size: size
            });
          }
          let info = map.get(value);
          if (sceneLayout) {
            info.sceneLayouts[sceneLayout.name] ||= {};
            info.sceneLayouts[sceneLayout.name][uilName] = true;
          }
          info.shaders[shader.fsName] ||= {};
          info.shaders[shader.fsName][key] = true;
        }
      }
    });
    let textures = Array.from(map.keys());
    textures.sort((a, b) => map.get(b).size - map.get(a).size);
    textures.forEach(texture => {
      let info = map.get(texture);
      let sceneLayouts = Object.keys(info.sceneLayouts);
      let shaders = Object.keys(info.shaders);
      let name = texture.src;
      if (!name && sceneLayouts.length) {
        name = Object.keys(info.sceneLayouts[sceneLayouts[0]])[0];
      }
      if (!name) {
        let uniforms = Object.keys(info.shaders[shaders[0]]);
        name = `${shaders[0]}/${uniforms[0]}`;
      }
      console.group(name);
      let compressed;
      let bgColor = getGradientHexString(Math.range(info.size, 512, 1024, 0, 0.5), "Cubic");
      compressed = texture.compressed === "ktx2" ? "✅ (ktx2)" : texture.compressed ? "⚠️ (ktx1)" : "❌";
      console.log(`%c ${info.size}`, `background-color: ${bgColor}; color: #000000;`, `Compressed: ${compressed}`);
      for (let sceneLayout in info.sceneLayouts) {
        console.log(`${sceneLayout}: ${Object.keys(info.sceneLayouts[sceneLayout]).join(", ")}`);
      }
      for (let shader in info.shaders) {
        console.log(`${shader}: ${Object.keys(info.shaders[shader]).join(", ")}`);
      }
      console.groupEnd(name);
    });
  };
  this.logVertices = function (sort = false) {
    if (!_shaders || !_shaders.length) {
      return;
    }
    let total = 0;
    let shaders = _shaders.filter(shader => shader._gl && Boolean(shader?.mesh?.geometry) && !(shader?.mesh instanceof Points)).map(shader => ({
      shader: shader,
      count: shader.mesh.geometry.isInstanced ? shader.mesh.geometry.attributes.position.count * shader.mesh.geometry.maxInstancedCount : shader.mesh.geometry.attributes.position.count
    }));
    if (sort) {
      shaders = shaders.sort((a, b) => b.count - a.count);
    }
    shaders.forEach(({
      shader: shader,
      count: count
    }) => {
      total += count;
      console.group(shader.mesh.uilName || shader.fsName);
      if (!shader.mesh.uilName) {
        console.log(shader.mesh);
      }
      console.log(`%c ${shader.mesh.geometry.isInstanced ? "Instanced" : ""} Vertices ${count}`, `background-color: ${function bgColor(count) {
        return getGradientHexString(Math.range(count, 15000, 30000, 0, 0.5));
      }(count)}; color: #000000;`);
      console.groupEnd();
    });
    console.log("%c TOTAL VERTICES " + total, "background-color: #ff00ff; color: #000000;");
  };
}, "static");
Class(function RTPool(_type, _size = 3, _format, _multisample = false, _samplesAmount = 4) {
  Inherit(this, Component);
  const _this = this;
  var _pool;
  var _indexed = {};
  this.nullRT = Utils3D.createRT(2, 2);
  this.nullRT.setSize = () => {};
  var _array = [];
  var _resizeDisabled = false;
  function createRT() {
    let rt = Utils3D.createRT(Stage.width * World.DPR, Stage.height * World.DPR, _type, _format, _multisample, _samplesAmount);
    rt.index = _pool.length();
    return rt;
  }
  function addListeners() {
    if (!_resizeDisabled) {
      _this.events.sub(Events.RESIZE, resizeHandler);
    }
  }
  function resizeHandler() {
    _array.forEach(rt => {
      rt.setSize(Stage.width * World.DPR, Stage.height * World.DPR);
    });
  }
  (function initPool() {
    _pool = new ObjectPool();
    for (let index = 0; index < _size; index++) {
      let rt = createRT();
      _pool.put(rt);
      _array.push(rt);
    }
  })();
  defer(addListeners);
  this.get("array", _ => _array);
  this.getRT = function (index) {
    if (index) {
      _indexed[index] ||= createRT();
      return _indexed[index];
    } else {
      return _pool.get() || createRT();
    }
  };
  this.putRT = function (rt) {
    if (rt.scissor) {
      delete rt.scissor;
    }
    if (rt !== _this.nullRT) {
      _pool.put(rt);
    }
  };
  this.setSize = function (width, height) {
    _this.disableResize();
    _array.forEach(rt => {
      rt.setSize(width, height);
    });
  };
  this.onDestroy = function () {
    let p = _pool.get();
    while (p) {
      p.dispose();
      p = _pool.get();
    }
  };
  this.clone = function (type = _type, size = _size, format = _format, multisample = _multisample, samplesAmount = _samplesAmount) {
    return new RTPool(type, size, format, multisample, samplesAmount);
  };
  this.disableResize = function () {
    _resizeDisabled = true;
    _this.events.unsub(Events.RESIZE, resizeHandler);
  };
}, "singleton");
Class(function PerformanceAnalyzer() {
  Inherit(this, Component);
  const _this = this;
  var _lowFrame = 0;
  function startRender() {
    _this.startRender(loop);
  }
  function loop() {
    let targetDelta = 1000 / Render.REFRESH_RATE;
    let realDelta = Render.DELTA;
    if (Math.abs(targetDelta - realDelta) > 2 && ++_lowFrame > Render.REFRESH_RATE * 2) {
      _this.stopRender(loop);
      (function reportLowFPS() {
        Dev.postPerfLog({
          message: "Unable to meet target framerate"
        });
      })();
    }
  }
  if (Hydra.LOCAL) {
    (function init() {
      _this.delayedCall(startRender, 10000);
    })();
  }
}, "static");
Class(function RenderCount() {
  const _this = this;
  var $container;
  var LOG;
  var _map = {};
  var _display = {};
  this.map = _map;
  (async function () {
    await Hydra.ready();
    _this.active = Utils.query("uil") || Utils.query("renderCount");
    LOG = _this.active && Utils.query("log");
    if (Utils.query("renderCount")) {
      (async function initUIL() {
        await Hydra.ready();
        ($container = Stage.create("RenderCount")).css({
          width: 175,
          height: "auto",
          paddingBottom: 5,
          bottom: 0,
          maxHeight: 400,
          overflowY: "scroll",
          position: "absolute"
        }).bg("#111").setZ(9999999);
      })();
    }
  })();
  this.add = function (name, detail, amt = 1) {
    if (_this.active) {
      if (_map[name] === undefined && (_map[name] = 0, $container)) {
        let $wrapper = $container.create("wrapper");
        $wrapper.css({
          position: "relative",
          width: "100%",
          height: 20
        });
        $wrapper.label = $wrapper.create("label");
        $wrapper.label.fontStyle("Arial", 12, "#fff").text(name).css({
          left: 10,
          position: "absolute"
        });
        $wrapper.value = $wrapper.create("value");
        $wrapper.value.fontStyle("Arial", 12, "#fff").text(0).css({
          right: 10,
          position: "absolute"
        });
        _display[name] = $wrapper;
      }
      if (LOG) {
        console.groupCollapsed(name);
        if (detail) {
          console.log(detail);
        }
        console.trace();
        console.groupEnd();
      }
      _map[name] += amt;
      _display[name]?.value?.text?.(_map[name] || "0");
    }
  };
  this.remove = function (name, amt = 1) {
    if (_this.active && _map[name]) {
      _map[name] -= amt;
      _display[name]?.value?.text?.(_map[name] || "0");
    }
  };
}, "static");
Class(function RenderMonitor() {
  Inherit(this, Component);
  const _this = this;
  let $container;
  let $frameDuration;
  let $buttonContainer;
  let $queryStats;
  let $activeToggle;
  let $logButton;
  let _paused = false;
  let $queries = [];
  let _frameDuration = 0;
  let _queries = [];
  let _results = {};
  let _ticker = 0;
  let _prevResults = {};
  let _capturingResult = false;
  const FRAME_INTERVAL = Render.REFRESH_RATE || 60;
  function getToggleLabel() {
    if (_paused) {
      return "resume";
    } else {
      return "pause";
    }
  }
  function getQueryName(q) {
    if (q?.obj?.mesh?.uilName) {
      return q?.obj?.fsName + " - " + q?.obj?.mesh?.uilName || "fs name missing";
    } else {
      return q?.obj?.fsName || "fs name missing";
    }
  }
  function createQueryResult(q) {
    const queryEl = $queryStats.create("query-result");
    queryEl.css({
      position: "relative",
      width: "100%",
      display: "flex",
      justifyContent: "space-between",
      alignItems: "ceter"
    });
    let name = getQueryName(q);
    if (name === "BlitPass") {
      name = "BlitPass (MSAA?)";
    }
    q.obj.__renderstatsname = name;
    queryEl.name = queryEl.create("shader-name").text(name);
    queryEl.name.css({
      position: "relative",
      color: "#ffffff",
      fontSize: "14px",
      opacity: 0.85
    });
    queryEl.duration = queryEl.create("render-duration");
    queryEl.duration.text(`${Math.round(q?.duration / q?.resultCount, 2).toFixed(2)} ms`);
    queryEl.duration.css({
      position: "relative",
      color: "#ffffff",
      fontSize: "14px",
      fontVariant: "tabular-nums"
    });
    queryEl.duration = q?.duration;
    queryEl.queryRef = q?.obj;
    queryEl.interact(event => {
      queryEl.name.css({
        opacity: event.action === "over" ? 1 : 0.85
      });
    }, _ => logResult(name, q));
    if (_capturingResult) {
      logResult(name, q);
    }
    $queries.push(queryEl);
  }
  function captureResults() {
    if (_paused) {
      for (let key in _prevResults) {
        const q = _prevResults[key];
        logResult(getQueryName(q), q);
      }
    }
    _capturingResult = true;
  }
  function logResult(name, q) {
    console.group(name);
    console.log(q.obj.mesh || q.obj);
    console.log(`render duration: ${Math.round(q?.duration / q?.resultCount, 2)}`);
    console.groupEnd();
  }
  function updateResults(query) {
    const key = "" + (query.id + " " + query.queryObject.fsName);
    if (_results.hasOwnProperty(key)) {
      _results[key].duration += query.timeElapsed;
      _results[key].resultCount++;
    } else {
      _results[key] = {
        obj: query.queryObject,
        duration: query.timeElapsed,
        resultCount: 1
      };
    }
    query.queryObject.renderTimeQuery = null;
    query.destroy();
  }
  function updateStats() {
    if (_this.active) {
      if (!_paused) {
        if (_ticker % FRAME_INTERVAL == 0) {
          (function displayResults() {
            $queries.forEach($q => $q.destroy());
            $queries.length = 0;
            for (let key in _results) {
              _results[key].duration;
            }
            const resultsAsArray = Object.entries(_results);
            resultsAsArray.sort((a, b) => b[1].duration - a[1].duration);
            _results = Object.fromEntries(resultsAsArray);
            for (let key in _results) {
              _frameDuration += _results[key].duration / _results[key].resultCount;
              createQueryResult(_results[key]);
            }
            $frameDuration?.duration.text(`${Math.round(_frameDuration, 2).toFixed(2)} ms`);
            _frameDuration = 0;
            _capturingResult = false;
            _prevResults = Object.assign({}, _results);
            _results = {};
            _queries = [];
          })();
        }
        _ticker++;
      }
    }
  }
  (async function () {
    await Hydra.ready();
    _this.active = Utils.query("renderMonitor") || Utils.query("rendermonitor");
    if (_this.active) {
      (function initUIL() {
        $container = Stage.create("RenderMonitor");
        const w = Device.mobile ? 375 : 500;
        $container.css({
          position: "fixed",
          width: `${w}px`,
          height: "auto",
          maxHeight: "300px",
          minHeight: "min-content",
          padding: 15,
          bottom: 0,
          left: 0,
          whiteSpace: "no-wrap",
          fontFamily: "Arial"
        }).bg("#111").setZ(99999);
        $buttonContainer = $container.create("render-monitor-button-container");
        $buttonContainer.css({
          position: "relative",
          width: "min-content",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        });
        $activeToggle = $buttonContainer.create("render-monitor-active-toggle", "button");
        $activeToggle.text(getToggleLabel());
        $activeToggle.css({
          position: "relative",
          marginBottom: "15px",
          marginRight: "5px",
          cursor: "pointer"
        });
        $activeToggle.div.onclick = () => {
          _paused = !_paused;
          $activeToggle.text(getToggleLabel());
        };
        $logButton = $buttonContainer.create("render-monitor-log", "button");
        $logButton.text("capture results");
        $logButton.css({
          position: "relative",
          width: "max-content",
          marginBottom: "15px",
          whiteSpace: "no-wrap",
          cursor: "pointer"
        });
        $logButton.div.onclick = () => {
          captureResults();
        };
        $frameDuration = $container.create("frame-duration");
        $frameDuration.css({
          position: "relative",
          width: "100%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px"
        });
        $frameDuration.label = $frameDuration.create("frame-duration-label").text("Total frame");
        $frameDuration.label.css({
          position: "relative",
          color: "#ffffff",
          fontSize: "14px",
          paddingRight: "14px"
        });
        $frameDuration.duration = $frameDuration.create("frame-duration-label").text(_frameDuration);
        $frameDuration.duration.css({
          position: "relative",
          color: "#ffffff",
          fontSize: "14px"
        });
        $queryStats = $container.create("query-stats");
        $queryStats.css({
          position: "relative",
          maxHeight: "200px",
          overflowY: "scroll",
          paddingBottom: "20px"
        });
      })();
    }
    if (_this.active) {
      Render.endFrame = updateStats;
    }
  })();
  this.get("results", _ => _results);
  this.get("queries", _ => _queries);
  this.get("frameDuration", _ => _frameDuration);
  this.captureResults = captureResults;
  this.createQuery = function createQuery(gl, obj) {
    return new RenderTimeQuery(gl, obj, updateResults);
  };
  this.updateResults = updateResults;
}, "static");
Class(function RenderStats() {
  const _this = this;
  var _trace;
  var _filter;
  var $container;
  var _map = {};
  var _display = {};
  function flush() {
    for (let key in _map) {
      _this.stats[key] = _map[key];
      if (_display[key]) {
        _display[key].value.text(_map[key] || "0");
      }
      _map[key] = 0;
    }
    _trace = null;
  }
  _this.stats = {};
  (async function () {
    await Hydra.ready();
    _this.active = Utils.query("renderStats");
    if (Utils.query("renderStats")) {
      (async function initUIL() {
        await Hydra.ready();
        ($container = Stage.create("RenderStats")).css({
          position: "fixed",
          width: 150,
          height: "auto",
          paddingTop: 5
        }).bg("#111").setZ(99999);
        if (Utils.query("uil")) {
          const left = RenderCount.active ? 150 : 0;
          $container.css({
            bottom: 0,
            left: left
          });
        }
      })();
    }
    Render.drawFrame = flush;
    let frames = 0;
    let prevTime = 0;
    let fps = Render.REFRESH_RATE;
    Render.start(_ => {
      frames += 1;
      if (Render.TIME >= prevTime + 1000) {
        fps = frames * 1000 / (Render.TIME - prevTime);
        fps = Math.round(fps, fps >= 1 ? 0 : 2);
        prevTime = Render.TIME;
        frames = 0;
      }
      _this.update("FPS", fps);
    });
  })();
  this.update = function (name, amt = 1, detail, detail2) {
    if (Hydra.LOCAL) {
      if (_trace == name) {
        if (_filter && detail) {
          if (!(typeof detail == "string" ? detail : Utils.getConstructorName(detail)).toLowerCase().includes(_filter.toLowerCase())) {
            return;
          }
        }
        console.groupCollapsed(name);
        if (detail) {
          console.log(typeof detail == "string" ? detail : Utils.getConstructorName(detail));
        }
        if (detail2) {
          console.log(detail2);
        }
        console.trace();
        console.groupEnd();
      }
      if (_map[name] === undefined && (_map[name] = 0, $container)) {
        let $wrapper = $container.create("wrapper");
        $wrapper.css({
          position: "relative",
          width: "100%",
          height: 20
        });
        $wrapper.label = $wrapper.create("label");
        $wrapper.label.fontStyle("Arial", 12, "#fff").text(name).css({
          left: 10,
          position: "absolute"
        });
        $wrapper.value = $wrapper.create("value");
        $wrapper.value.fontStyle("Arial", 12, "#fff").text(0).css({
          right: 10,
          position: "absolute"
        });
        _display[name] = $wrapper;
      }
      _map[name] += amt;
    }
  };
  this.trace = function (name, filter = null) {
    _trace = name;
    _filter = filter;
  };
  this.log = function () {
    for (let key in _this.stats) {
      console.log(key, _this.stats[key]);
    }
    console.log("----");
  };
}, "static");
Class(function RenderTimeQuery(_gl, shader, resultavailableCB = () => {}) {
  Inherit(this, Component);
  const _this = this;
  _this.durationQuery = null;
  _this.testInProgress = false;
  _this.resultsAvailable = false;
  _this.queryEnded = true;
  _this.timeElapsed = 0;
  _this.prevTimeElapsed = 0;
  _this.inactive = false;
  _this.inactivityAttempts = 100;
  const ext = Renderer.extensions.disjointTimerQuery;
  function endDurationQuery() {
    if (!_this.queryEnded) {
      _this.queryEnded = true;
      _gl.endQuery(ext.TIME_ELAPSED_EXT);
    }
  }
  function checkQueryResults() {
    let available = _gl.getQueryParameter(_this.durationQuery, _gl.QUERY_RESULT_AVAILABLE);
    let disjoint = _gl.getParameter(ext.GPU_DISJOINT_EXT);
    _this.prevTimeElapsed = _this.timeElapsed;
    if (available && !disjoint) {
      let elapsedTime = _gl.getQueryParameter(_this.durationQuery, _gl.QUERY_RESULT);
      shader.renderDuration = _this.timeElapsed = function timeInMS(resolve) {
        return Math.round(resolve / 1000000, 2);
      }(elapsedTime);
      _this.resultsAvailable = true;
    }
    if (available || disjoint) {
      deleteQueries();
      resultavailableCB(_this);
    }
  }
  function deleteQueries() {
    _gl.deleteQuery(_this.durationQuery);
    _this.durationQuery = null;
  }
  (async function () {
    await Hydra.ready();
    if (ext) {
      _this.queryObject = shader;
      _this.id = shader.mesh?.id || shader.parent?.__id;
      shader.renderTimeQuery = _this;
    } else {
      console.error("extension not available");
    }
  })();
  this.beginTest = function beginTest() {
    if (spector) {
      const v = Object.values(RenderMonitor.results).find(index => index.obj === shader);
      const name = v?.obj?.__renderstatsname;
      spector.log(`RenderMonitor:START = ${name}`);
    }
    if (_this.queryObject) {
      if (!_this.testInProgress) {
        _this.testInProgress = true;
        _this.queryEnded = false;
        _this.resultsAvailable = false;
        _this.resultsReady = Promise.create();
        _gl.getParameter(ext.GPU_DISJOINT_EXT);
        (function initDrawDurationQuery() {
          if (!_this.durationQuery) {
            _this.durationQuery = _gl.createQuery();
            _gl.beginQuery(ext.TIME_ELAPSED_EXT, _this.durationQuery);
          }
        })();
      }
    }
  };
  this.endTest = function endTest(force = false) {
    if (spector) {
      const v = Object.values(RenderMonitor.results).find(index => index.obj === shader);
      const name = v?.obj?.__renderstatsname;
      const duration = v?.duration / v?.resultCount;
      spector.log(`RenderMonitor:END = ${name}; duration = ${duration}ms`);
    }
    if (force) {
      _this.testInProgress = false;
      endDurationQuery();
      deleteQueries();
      _gl.getParameter(ext.GPU_DISJOINT_EXT);
      return;
    }
    if (_this.durationQuery && _this.testInProgress) {
      endDurationQuery();
      checkQueryResults();
    }
  };
  this.deleteQueries = deleteQueries;
});
Class(function RenderTimer() {
  const _this = this;
  var $container;
  var _display = {};
  var _times = {};
  (async function () {
    await Hydra.ready();
    _this.active = Utils.query("renderTimer");
    if (_this.active) {
      (async function initUIL() {
        ($container = Stage.create("RenderTimer")).css({
          position: "absolute",
          width: 150,
          height: "auto",
          paddingBottom: 5,
          bottom: 0,
          right: 0
        }).bg("#111").setZ(9999999);
      })();
    }
  })();
  this.start = function (name) {
    _times[name] = performance.now();
  };
  this.stop = function (name) {
    if (!_display[name] && $container) {
      let $wrapper = $container.create("wrapper");
      $wrapper.css({
        position: "relative",
        width: "100%",
        height: 20
      });
      $wrapper.label = $wrapper.create("label");
      $wrapper.label.fontStyle("Arial", 12, "#fff").text(name).css({
        left: 10
      });
      $wrapper.value = $wrapper.create("value");
      $wrapper.value.fontStyle("Arial", 12, "#fff").text(0).css({
        right: 10
      });
      _display[name] = $wrapper;
    }
    if (_display[name]) {
      _display[name].value.text((performance.now() - _times[name]).toFixed(3) || "0");
    }
  };
}, "static");
Class(function FBR(_shader) {
  _shader.addUniforms({
    tMatcap: {
      value: null
    },
    tMRO: {
      value: null,
      getTexture: Utils3D.getRepeatTexture
    },
    tNormal: {
      value: null,
      getTexture: Utils3D.getRepeatTexture
    },
    uNormalStrength: {
      value: 1
    },
    uLight: {
      value: new Vector4(1, 1, 1, 1)
    },
    uColor: {
      value: new Color()
    }
  });
}, _ => {
  window.fbr = FBR;
});
Class(function Fluid(_simSize = 128, _dyeSize = 512, _rect = Stage) {
  Inherit(this, Component);
  const _this = this;
  var _fbos = {};
  var _scenes = {};
  var _tmpVec = new Vector2();
  var _lastSplat = Render.TIME;
  if (typeof _simSize == "object" && _simSize.isAppState) {
    let params = _simSize;
    _simSize = params.simSize || 129;
    _dyeSize = params.dyeSize || 512;
    _rect = params.rect || Stage;
  }
  const DYE_WIDTH = _dyeSize;
  const DYE_HEIGHT = _dyeSize;
  const SIM_WIDTH = _simSize;
  const SIM_HEIGHT = _simSize;
  const config = {
    DENSITY_DISSIPATION: 0.97,
    VELOCITY_DISSIPATION: 0.98,
    PRESSURE_DISSIPATION: 0.8,
    PRESSURE_ITERATIONS: 20,
    CURL: 30,
    DEBUG_MOUSE: true,
    SPLAT_RADIUS: 0.25
  };
  function updateParamsHz(param) {
    if ((param = Math.clamp(param)) == 0) {
      return 0;
    } else {
      return Math.exp(Math.log(param) * Render.HZ_MULTIPLIER);
    }
  }
  function loop() {
    _scenes.curl.uniforms.uVelocity.value = _fbos.velocity.read;
    _scenes.curl.render(_fbos.curl.fbo);
    _scenes.vorticity.uniforms.uVelocity.value = _fbos.velocity.read;
    _scenes.vorticity.uniforms.uCurl.value = _fbos.curl.fbo;
    _scenes.vorticity.uniforms.curl.value = config.CURL;
    _scenes.vorticity.render(_fbos.velocity.write);
    _fbos.velocity.swap();
    _scenes.divergence.uniforms.uVelocity.value = _fbos.velocity.read;
    _scenes.divergence.render(_fbos.divergence.fbo);
    _scenes.clear.uniforms.uTexture.value = _fbos.pressure.read;
    _scenes.clear.uniforms.value.value = updateParamsHz(config.PRESSURE_DISSIPATION);
    _scenes.clear.render(_fbos.pressure.write);
    _fbos.pressure.swap();
    _scenes.pressure.uniforms.uDivergence.value = _fbos.divergence.fbo;
    for (let index = 0; index < config.PRESSURE_ITERATIONS; index++) {
      _scenes.pressure.uniforms.uPressure.value = _fbos.pressure.read;
      _scenes.pressure.render(_fbos.pressure.write);
      _fbos.pressure.swap();
    }
    _scenes.gradientSubtract.uniforms.uPressure.value = _fbos.pressure.read;
    _scenes.gradientSubtract.uniforms.uVelocity.value = _fbos.velocity.read;
    _scenes.gradientSubtract.render(_fbos.velocity.write);
    _fbos.velocity.swap();
    _scenes.advection.uniforms.texelSize.value.set(1 / SIM_WIDTH, 1 / SIM_HEIGHT);
    _scenes.advection.uniforms.uVelocity.value = _fbos.velocity.read;
    _scenes.advection.uniforms.uSource.value = _fbos.velocity.read;
    _scenes.advection.uniforms.dissipation.value = updateParamsHz(config.VELOCITY_DISSIPATION);
    _scenes.advection.render(_fbos.velocity.write);
    _fbos.velocity.swap();
    _scenes.advection.uniforms.texelSize.value.set(1 / DYE_WIDTH, 1 / DYE_HEIGHT);
    _scenes.advection.uniforms.uVelocity.value = _fbos.velocity.read;
    _scenes.advection.uniforms.uSource.value = _fbos.density.read;
    _scenes.advection.uniforms.dissipation.value = updateParamsHz(config.DENSITY_DISSIPATION);
    _scenes.advection.render(_fbos.density.write);
    _fbos.density.swap();
    _scenes.display.uniforms.uTexture.value = _fbos.density.read;
    _scenes.display.uniforms.texelSize.value.set(1 / _rect.width, 1 / _rect.height);
    _scenes.display.render(_this.rt);
  }
  this.rt = Utils3D.createRT(_rect.width, _rect.height);
  this.fbos = _fbos;
  this.additiveBlending = true;
  _this.rt.disableDepth = true;
  (function initFBOs() {
    _fbos.density = _this.initClass(FluidFBO, DYE_WIDTH, DYE_HEIGHT, Texture.LINEAR);
    _fbos.velocity = _this.initClass(FluidFBO, SIM_WIDTH, SIM_HEIGHT, Texture.LINEAR);
    _fbos.divergence = _this.initClass(FluidFBO, SIM_WIDTH, SIM_HEIGHT, Texture.NEAREST);
    _fbos.curl = _this.initClass(FluidFBO, SIM_WIDTH, SIM_HEIGHT, Texture.NEAREST);
    _fbos.pressure = _this.initClass(FluidFBO, SIM_WIDTH, SIM_HEIGHT, Texture.NEAREST);
  })();
  (function initScenes() {
    _scenes.curl = _this.initClass(FluidScene, "fluidBase", "curlShader", {
      texelSize: {
        value: new Vector2(1 / SIM_WIDTH, 1 / SIM_HEIGHT)
      },
      uVelocity: {
        value: null
      },
      depthWrite: false
    });
    _scenes.vorticity = _this.initClass(FluidScene, "fluidBase", "vorticityShader", {
      texelSize: {
        value: new Vector2(1 / SIM_WIDTH, 1 / SIM_HEIGHT)
      },
      uVelocity: {
        value: null
      },
      uCurl: {
        value: null
      },
      curl: {
        value: config.CURL
      },
      dt: {
        value: 1 / Render.REFRESH_RATE
      }
    });
    _scenes.divergence = _this.initClass(FluidScene, "fluidBase", "divergenceShader", {
      texelSize: {
        value: new Vector2(1 / SIM_WIDTH, 1 / SIM_HEIGHT)
      },
      uVelocity: {
        value: null
      }
    });
    _scenes.clear = _this.initClass(FluidScene, "fluidBase", "clearShader", {
      uTexture: {
        value: null
      },
      value: {
        value: config.PRESSURE_DISSIPATION
      }
    });
    _scenes.pressure = _this.initClass(FluidScene, "fluidBase", "pressureShader", {
      texelSize: {
        value: new Vector2(1 / SIM_WIDTH, 1 / SIM_HEIGHT)
      },
      uPressure: {
        value: null
      },
      uDivergence: {
        value: null
      }
    });
    _scenes.gradientSubtract = _this.initClass(FluidScene, "fluidBase", "gradientSubtractShader", {
      texelSize: {
        value: new Vector2(1 / SIM_WIDTH, 1 / SIM_HEIGHT)
      },
      uPressure: {
        value: null
      },
      uVelocity: {
        value: null
      }
    });
    _scenes.advection = _this.initClass(FluidScene, "fluidBase", "advectionShader", {
      texelSize: {
        value: new Vector2(1 / SIM_WIDTH, 1 / SIM_HEIGHT)
      },
      uVelocity: {
        value: null
      },
      uSource: {
        value: null
      },
      dt: {
        value: 1 / Render.REFRESH_RATE
      },
      dissipation: {
        value: config.VELOCITY_DISSIPATION
      }
    });
    _scenes.display = _this.initClass(FluidScene, "fluidBase", "displayShader", {
      texelSize: {
        value: new Vector2(1 / _rect.width, 1 / _rect.height)
      },
      uTexture: {
        value: null
      }
    });
    _scenes.splat = _this.initClass(FluidScene, "fluidBase", "splatShader", {
      uTarget: {
        value: null
      },
      aspectRatio: {
        value: _rect.width / _rect.height
      },
      point: {
        value: new Vector2()
      },
      prevPoint: {
        value: new Vector2()
      },
      color: {
        value: new Vector3()
      },
      bgColor: {
        value: new Color("#000000")
      },
      radius: {
        value: config.SPLAT_RADIUS / 100
      },
      canRender: {
        value: 0
      },
      uAdd: {
        value: 1
      }
    });
  })();
  _this.startRender(loop);
  this.updateConfig = function (key, value) {
    config[key] = value;
  };
  this.drawInput = function (x, y, dx, dy, color, radius = config.SPLAT_RADIUS, independent) {
    _scenes.splat.uniforms.uTarget.value = _fbos.velocity.read;
    _scenes.splat.uniforms.radius.value = radius / 200;
    _scenes.splat.uniforms.aspectRatio.value = _rect.width / _rect.height;
    _tmpVec.set(x / _rect.width, 1 - y / _rect.height);
    let now = Render.TIME;
    let delta = now - _lastSplat;
    _lastSplat = now;
    if (delta > 50 || independent) {
      _scenes.splat.uniforms.prevPoint.value.copy(_tmpVec);
    } else {
      _scenes.splat.uniforms.prevPoint.value.copy(_scenes.splat.uniforms.point.value);
    }
    _scenes.splat.uniforms.point.value.copy(_tmpVec);
    _scenes.splat.uniforms.color.value.set(dx, -dy, 1);
    _scenes.splat.uniforms.uAdd.value = 1;
    _scenes.splat.render(_fbos.velocity.write);
    _fbos.velocity.swap();
    _scenes.splat.uniforms.uTarget.value = _fbos.density.read;
    _scenes.splat.uniforms.color.value.set(color.r, color.g, color.b);
    _scenes.splat.uniforms.uAdd.value = _this.additiveBlending ? 1 : 0;
    _scenes.splat.render(_fbos.density.write, true);
    _fbos.density.swap();
    _scenes.splat.uniforms.canRender.value = 1;
  };
});
Class(function FluidFBO(_width, _height, _filter) {
  Inherit(this, Component);
  const _this = this;
  const type = Device.mobile || Renderer.type != Renderer.WEBGL1 ? Texture.HALF_FLOAT : Texture.FLOAT;
  var _fbo1 = new RenderTarget(_width, _height, {
    minFilter: _filter,
    magFilter: _filter,
    format: Texture.RGBAFormat,
    type: type
  });
  var _fbo2 = new RenderTarget(_width, _height, {
    minFilter: _filter,
    magFilter: _filter,
    format: Texture.RGBAFormat,
    type: type
  });
  this.fbo = _fbo1;
  this.uniform = {
    value: _fbo1
  };
  _fbo1.disableDepth = true;
  _fbo2.disableDepth = true;
  _fbo1.generateMipmaps = false;
  _fbo2.generateMipmaps = false;
  this.swap = function () {
    let temp = _fbo1;
    _fbo1 = _fbo2;
    _fbo2 = temp;
    _this.uniform.value = _fbo1;
  };
  this.get("read", _ => _fbo1);
  this.get("write", _ => _fbo2);
});
Class(function FluidLayer(_input, _group) {
  Inherit(this, Object3D);
  var _fluid;
  var _config;
  var _this = this;
  (function initConfig() {
    _this.uilInput = _input;
    _this.uilGroup = _group;
    (_config = InputUIL.create(_input.prefix + "fluid", _group)).setLabel("Fluid Config");
    _config.add("dyeSize", 512);
    _config.add("simSize", 128);
    _config.add("velocity", 0.98);
    _config.add("density", 0.97);
    _config.add("pressure", 0.8);
    _config.add("iterations", 5);
    _config.add("curl", 30);
    _config.add("defaultRadius", 25);
    _config.addToggle("debugMouse", false);
  })();
  (function initFluid() {
    let rect = Stage;
    let wildcard = _input.get("wildcard");
    if (wildcard && wildcard.includes("x")) {
      let split = wildcard.split("x");
      rect = {
        width: Number(split[0]),
        height: Number(split[1])
      };
    }
    _fluid = _this.initClass(Fluid, _config.getNumber("simSize"), _config.getNumber("dyeSize"), rect);
    _this.rt = _fluid.rt;
    _this.fbos = _fluid.fbos;
    _config.onUpdate = key => {
      switch (key) {
        case "velocity":
          _fluid.updateConfig("VELOCITY_DISSIPATION", _config.getNumber(key));
          break;
        case "density":
          _fluid.updateConfig("DENSITY_DISSIPATION", _config.getNumber(key));
          break;
        case "pressure":
          _fluid.updateConfig("PRESSURE_DISSIPATION", _config.getNumber(key));
          break;
        case "iterations":
          _fluid.updateConfig("PRESSURE_ITERATIONS", _config.getNumber(key));
          break;
        case "curl":
          _fluid.updateConfig("CURL", _config.getNumber(key));
          break;
        case "defaultRadius":
          _fluid.updateConfig("SPLAT_RADIUS", _config.getNumber(key));
          break;
        case "debugMouse":
          _fluid.updateConfig("DEBUG_MOUSE", _config.get(key));
      }
    };
    ["velocity", "density", "pressure", "iterations", "curl", "defaultRadius", "debugMouse"].forEach(_config.onUpdate);
  })();
  this.initMesh = function initMesh() {
    let shader = _this.initClass(Shader, "ScreenQuad", {
      tMap: {
        value: _fluid.rt
      }
    });
    let mesh = new Mesh(World.QUAD, shader);
    _this.add(mesh);
    _this.mesh = mesh;
  };
  this.drawInput = _fluid.drawInput;
  this.set("additiveBlending", v => _fluid.additiveBlending = v);
  this.applyTo = function (shader) {
    shader.uniforms.tFluid = _this.fbos.velocity.uniform;
    shader.uniforms.tFluidMask = {
      value: _this
    };
  };
});
Class(function FluidScene(_vs, _fs, _uniforms) {
  Inherit(this, Component);
  const _this = this;
  var _scene = new Scene();
  (function () {
    _uniforms.depthWrite = false;
    let shader = _this.initClass(Shader, _vs, _fs, _uniforms);
    let mesh = new Mesh(World.QUAD, shader);
    shader.depthWrite = false;
    mesh.noMatrices = true;
    _scene.add(mesh);
    _this.uniforms = shader.uniforms;
  })();
  this.render = function (rt) {
    World.RENDERER.autoClear = false;
    World.RENDERER.renderSingle(_scene.children[0], World.CAMERA, rt);
    World.RENDERER.autoClear = true;
  };
});
Class(function FXAA() {
  Inherit(this, NukePass);
  this.uniforms = {
    tMask: {
      value: null
    }
  };
  this.init("FXAA", "FXAA");
  this.setMask = function (texture) {
    this.uniforms.tMask.value = texture;
  };
});
Class(function FXScroll(_params = {}) {
  Inherit(this, Object3D);
  const _this = this;
  var $element;
  var _transitionShader;
  var _renderManager;
  var _views = [];
  function loop() {
    _renderManager.render();
    for (let index = _views.length - 1; index > -1; index--) {
      let view = _views[index];
      if (view.scrollNormal != null && view.__scrollCamera) {
        let camera = view.__scrollCamera;
        let y = view.__scrollY;
        camera.group.position.y = y * view.scrollNormal;
      }
    }
    let scroll = _renderManager.controller.overallScroll;
    if (scroll > 0) {
      _this.progress = scroll;
    }
  }
  function findRouter() {
    let p = _this.parent;
    while (p) {
      if (p.getState) {
        return p;
      }
      p = p.parent;
    }
  }
  function navigate(view) {
    let route = view.__scrollRoute;
    if (route) {
      findRouter()?.navigate(route);
    } else {
      let privateRoute = view.__privateRoute;
      if (privateRoute) {
        findRouter()?.replaceState("");
        AppState.set("Router/state", privateRoute);
      }
    }
  }
  async function initRoute() {
    if (_this.flag("initializing")) {
      return;
    }
    _this.flag("initializing", true, 2000);
    if (!_views.length) {
      await _this.wait(_ => !!_views.length);
    }
    await defer();
    if (_this._invisible) {
      return;
    }
    let router = findRouter();
    router.virtualRoutes = true;
    if (!router) {
      return;
    }
    let state = router.getState();
    AppState.set("Router/state", state);
    if (state && state.includes("/")) {
      state = state.split("/")[0];
    }
    (async function sortAndInitialize(state) {
      let foundFirst = false;
      let sortedViews = [..._views];
      if (_params.initializeSort) {
        sortedViews.forEach(view => {
          if (view.__scrollRoute == state) {
            view.__initIndex = 0;
            foundFirst = view;
          }
        });
        if (!foundFirst) {
          sortedViews[0].__initIndex = 0;
          foundFirst = sortedViews[0];
        }
        sortedViews.forEach(view => {
          if (view.__initIndex == null) {
            let myIndex = _views.indexOf(view);
            let firstIndex = sortedViews.indexOf(foundFirst);
            view.__initIndex = Math.abs(myIndex - firstIndex);
          }
        });
        sortedViews.sort((a, b) => a.__initIndex - b.__initIndex);
      }
      sortedViews.forEach(async (ref, i) => {
        if (ref.nuke) {
          await Initializer3D.uploadNuke(ref.nuke);
        }
        const group = ref.layout || ref.scene || ref.group || ref.element?.group;
        if (group) {
          await Initializer3D.detectUploadAll(group, i == 0);
          if (i == sortedViews.length - 1) {
            AppState.set("FXScroll/initialized", true);
          }
          if (i == 0) {
            AppState.set("FXScroll/firstScene");
          }
        }
      });
    })(state);
    for (let index = 0; index < _views.length; index++) {
      let view = _views[index];
      if (view.__scrollRoute == state) {
        _renderManager.controller.scroll = view.start + 20;
        return;
      }
    }
    navigate(_views[0]);
  }
  function resizeHandler() {
    _transitionShader.set("uRatio", Stage.width / Stage.height);
  }
  function handleViewChange({
    view: view
  }) {
    if (!_this.flag("initializing") && !AppState.get("Router/state")?.includes("work/")) {
      navigate(view);
    }
  }
  this.views = _views;
  this.progress = 0;
  (function initHTML() {
    ($element = Stage.create("FXScroll")).css({
      position: "fixed",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
      zIndex: 2
    });
    $element._scrollParent = true;
    _this.element = $element;
  })();
  (function initLogic() {
    _transitionShader = _this.initClass(Shader, "FXScrollTransition", {
      tNormal: {
        value: Utils3D.getRepeatTexture("assets/images/pbr/damaged_road_normal.png")
      },
      tMap1: {
        value: null
      },
      tMap2: {
        value: null
      },
      uRatio: {
        value: Stage.width / Stage.height
      },
      uTransition: {
        value: 0
      },
      uVelocity: {
        value: 0
      },
      uAngle: {
        value: _params.angle || 0
      }
    });
    _renderManager = _this.initClass(ScrollRenderManager, _this, _transitionShader, {
      container: $element,
      keyboard: _params.keyboard === undefined || typeof _params.keyboard != "boolean" || _params.keyboard,
      smoothScroll: true,
      pingPong: _params.pingPong || false
    });
    _this.events.sub(_renderManager.controller, ScrollController.VIEW_CHANGE, handleViewChange);
  })();
  _this.startRender(loop);
  _this.onResize(resizeHandler);
  this.onVisible = function () {
    initRoute();
  };
  this.scrollTo = function (scroll, time) {
    if (time > 0) {
      let v = {
        value: _renderManager.controller.scroll
      };
      tween(v, {
        value: scroll?.start ? scroll.start + 20 : scroll
      }, time, "linear").onUpdate(_ => {
        _renderManager.controller.scroll = v.value;
      });
    } else {
      _renderManager.controller.scroll = scroll?.start ? scroll.start + 20 : scroll;
    }
  };
  this.get("renderManager", () => _renderManager);
  this.parent.lockScroll = function () {
    _renderManager.controller.lock();
  };
  this.parent.unlockScroll = function () {
    _renderManager.controller.unlock();
  };
  this.parent._initFXScroll = async function (list) {
    for (let index = 0; index < list.length; index++) {
      let obj = list[index];
      for (let key in obj) {
        let value = obj[key];
        if (value.charAt?.(0) == "$") {
          await _this.wait(_this.parent, value.slice(1));
          obj[key] = _this.parent[value.slice(1)];
        }
      }
      let view = obj.view;
      view.__scrollElement = $("scrollElement");
      let vh = obj.vh;
      if (_params.pageScalar) {
        vh *= _params.pageScalar;
      }
      view.__scrollElement.size("100%", Number(Math.max(1, vh)) * 105 + "vh").css({
        position: "absolute"
      });
      if (obj.cameraLayer) {
        view.layout?.getLayer(obj.cameraLayer).then(camera => {
          view.__scrollCamera = camera;
        });
      }
      if (obj.route) {
        view.__scrollRoute = obj.route;
      }
      if (obj.privateRoute) {
        view.__privateRoute = obj.privateRoute;
      }
      if (obj.cameraMove) {
        view.__scrollY = Number(obj.cameraMove);
      }
      _views.push(view);
      $element.add(view.__scrollElement);
      view.attachElementToScroll = el => view.__scrollCamera.add(el);
    }
    _renderManager.show(_this);
    initRoute();
  };
});
Class(function FXScrollUI() {
  let fxScrollRoot;
  let p = this.parent;
  while (p) {
    if (p.scene instanceof Scene) {
      fxScrollRoot = p;
    }
    p = p.parent;
  }
  fxScrollRoot.scrollContainer = this.element;
  this.element.visible = false;
});
Class(function ScrollController(_object, _params) {
  Inherit(this, Component);
  const _this = this;
  var _virtualScroll;
  var _views;
  this.position = 0;
  this.last = 0;
  this.delta = 0;
  this.direction = 0;
  this.index1 = 0;
  this.index2 = 0;
  this.progress = 0;
  var _index = 0;
  var _bottomScrolled = false;
  var _timer = null;
  var _virtualValue = 0;
  var _totalHeight = 0;
  function debounceResize() {
    Utils.debounce(resize, 250);
  }
  function removeHandlers() {
    _this.events.unsub(Events.RESIZE, debounceResize);
    _this.stopRender(loop);
    _this.events.unsub(Keyboard.DOWN, keydown);
  }
  function keydown(event) {
    if (_views) {
      switch (event.code) {
        case "Tab":
          (function handleTabNav() {
            if (_params.virtualScroll && !_this.smoothScroll) {
              return;
            }
            defer(() => {});
          })();
          break;
        case "ArrowUp":
          moveScroll(Stage.height * -0.25);
          break;
        case "ArrowDown":
          moveScroll(Stage.height * 0.25);
      }
    }
  }
  function moveScroll(s) {
    if (_params.keyboard || _params.virtualScroll) {
      if (_params.virtualScroll) {
        _virtualValue += Math._round(s);
      } else {
        _this.object.div.scrollTop += Math._round(s);
      }
    }
  }
  async function resize() {
    if (_views && !_this._invisible) {
      _totalHeight = 0;
      if (_virtualScroll) {
        _views.forEach(view => {
          view.start = _totalHeight;
          let height = view.height;
          view.end = view.start + view.height;
          _totalHeight += height;
        });
      } else {
        await defer();
        _views.forEach(async view => {
          let layout = view.__scrollElement;
          if (layout.ready) {
            await layout.ready();
          }
          layout.css({
            top: _totalHeight
          });
          view.start = _totalHeight;
          layout.start = _totalHeight;
          let height = layout.div.getBoundingClientRect().height;
          view.height = height;
          layout.height = height;
          _totalHeight += height;
          view.end = view.start + view.height;
          if (layout.parallax) {
            layout.willChange("transform");
          }
        });
        __body;
      }
      update();
    }
  }
  function loop() {
    if (_this.flag("active")) {
      if (_virtualScroll) {
        _virtualValue += _virtualScroll.delta.y * 0.7;
        if (!_params.infinite) {
          _virtualValue = Math.clamp(_virtualValue, 0, _totalHeight);
        }
        _this.position = Math.lerp(_virtualValue, _this.position, ScrollController.LERP);
      } else if (_this.smoothScroll) {
        _this.position = Math.floor(Math.lerp(_this.object.div.scrollTop, _this.position, ScrollController.LERP));
      } else {
        _this.position = _this.object.div.scrollTop;
      }
      _this.delta = _this.position - _this.last;
      _this.last = _this.position;
      _this.direction = Math.sign(_this.delta);
      _this.overallScroll = Math.range((_this.position + Stage.height) / _totalHeight, 0.03, 1, 0, 1, true);
      update();
    }
  }
  (function initParams() {
    _params ||= {};
    _this.object = _object;
    _this.object.overflowScroll({
      y: true
    });
    _this.smoothScroll = _params.smoothScroll !== false;
  })();
  (function style() {
    if (!_params.virtualScroll) {
      if (_this.smoothScroll) {
        _this.object.css({
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          overflowY: "scroll"
        });
      } else {
        _this.object.css({
          width: "100%"
        });
      }
    }
  })();
  if (_params.virtualScroll) {
    _virtualScroll = Scroll.createUnlimited();
  }
  let _sec = new Array(3);
  function update() {
    if (!_views) {
      return;
    }
    if (_params.infinite) {
      return function updateInfinite() {
        let offset = _views[1].start;
        if (!offset) {
          return;
        }
        let height = _totalHeight;
        let prevActiveView = _views[_this.index1];
        if (prevActiveView) {
          prevActiveView.active = false;
        }
        _sec[0] = Math.floor(Math.mod(_this.position, height) / offset);
        _sec[2] = Math.floor(Math.mod(_this.position + Stage.height, height) / offset);
        _this.index1 = _sec[0];
        _this.index2 = _sec[2];
        let extraPadding = Stage.height / offset;
        if (extraPadding === 1) {
          extraPadding = 0;
        }
        _this.progress = Math.range(Math.fract(_this.position / offset), extraPadding, 1, 0, 1, true);
        _views[_this.index1].active = true;
        parallax(_views[_this.index1]);
        parallax(_views[_this.index2]);
        if (_index !== _this.index1) {
          _index = _this.index1;
          let event = {
            index: _index,
            direction: _this.direction,
            view: _views[_index]
          };
          _this.events.fire(ScrollController.VIEW_CHANGE, event);
        }
      }();
    }
    _this.smoothScroll;
    let prevActiveView = _views[_this.index1];
    if (prevActiveView) {
      prevActiveView.active = false;
    }
    let height = 0;
    for (let index = 0, l = _views.length; index < l; index++) {
      let view = _views[index];
      height += view.height;
      view.scrollNormal = -1;
      view.scrollProgress = 0;
      if (view.scrollContainer) {
        view.scrollContainer.visible = false;
      }
      if (_this.position < height) {
        _this.index1 = index;
        _this.index2 = index + 1;
        if (_this.index2 > l - 1) {
          _this.index2 = l - 1;
        }
        break;
      }
    }
    let current = Math.max(_this.position + Stage.height - _views[_this.index2].start, 0);
    _this.progress = current / Stage.height;
    _views[_this.index1].active = true;
    parallax(_views[_this.index1]);
    parallax(_views[_this.index2]);
    if (_index !== _this.index1) {
      _index = _this.index1;
      let event = {
        index: _index,
        direction: _this.direction,
        view: _views[_index]
      };
      _this.events.fire(ScrollController.VIEW_CHANGE, event);
    }
    if (Math.abs(_totalHeight - Stage.height - _this.position) < Stage.height * 0.2) {
      if (!_bottomScrolled) {
        _bottomScrolled = true;
        _timer = _this.delayedCall(() => {
          let event = {
            index: _this.index2,
            direction: 1,
            view: _views[_this.index2]
          };
          _this.events.fire(ScrollController.BOTTOM, event);
        }, 850);
      }
    } else {
      if (_timer) {
        clearTimeout(_timer);
        _timer = null;
      }
      _bottomScrolled &&= false;
    }
  }
  function parallax(view) {
    let current = 0;
    let progress = 0;
    if (_params.infinite) {
      let pos = _this.position + Stage.height - view.start;
      current = Math.fract(pos / _totalHeight) * _totalHeight;
      progress = Math.clamp(current / (view.height + Stage.height), 0, 1);
    } else {
      current = _this.position + Stage.height - view.start;
      progress = Math.clamp(current / (view.height + Stage.height), 0, 1);
    }
    if (isNaN(progress)) {
      progress = 0;
    }
    view.scrollProgress = progress;
    view.scrollNormal = Math.range(progress, 0, 1, 1, -1);
    view.scrollDirection = _this.direction;
    view.scrollTransition = _this.progress;
    let layout = view.ui || view;
    let currentScroll = _this.scroll;
    if (layout.scrollContainer && progress > 0) {
      let target = view.start - currentScroll;
      if (layout.scrollContainer.stickyY != null) {
        if (layout.scrollContainer.releaseY != null) {
          let percent = layout.scrollContainer.releaseY * Stage.height / view.height;
          if (view.scrollProgress > percent) {
            let pixels = (view.scrollProgress - percent) * view.height;
            target = layout.scrollContainer.stickyY * Stage.height - pixels;
          } else {
            target = Math.max(layout.scrollContainer.stickyY * Stage.height, target);
          }
        } else {
          target = Math.max(layout.scrollContainer.stickyY * Stage.height, target);
        }
      }
      layout.scrollContainer.y = Math.lerp(target, layout.scrollContainer.y, ScrollController.LERP);
      if (layout.scrollContainer.fxScrollSetup) {
        layout.scrollContainer.show();
      } else {
        layout.scrollContainer.fxScrollSetup = true;
        layout.scrollContainer.y = target;
      }
      if (layout.scrollContainer.transform) {
        layout.scrollContainer.transform();
      }
    }
  }
  this.get("totalHeight", () => _totalHeight);
  this.get("scroll", _ => _params.virtualScroll ? _virtualValue : _this.object.div.scrollTop);
  this.set("scroll", s => {
    if (_params.virtualScroll) {
      _virtualValue = Math._round(s);
    } else {
      _this.object.div.scrollTop = Math._round(s);
    }
  });
  this.show = function (page) {
    if (_this.smoothScroll) {
      _params.virtualScroll;
    }
    page;
    _views = page.views;
    _this.scroll = 0;
    _this.position = 0;
    _virtualValue = 0;
    resize();
    (function addHandlers() {
      _this.events.sub(Events.RESIZE, debounceResize);
      _this.startRender(loop);
      _this.events.sub(Keyboard.DOWN, keydown);
    })();
    _this.flag("active", true);
  };
  this.hide = function (page) {
    removeHandlers();
    _this.flag("active", false);
  };
  this.lock = function () {
    if (!_params.virtualScroll) {
      _this.object.css({
        overflow: "hidden"
      });
    }
  };
  this.unlock = function () {
    if (!_params.virtualScroll) {
      _this.object.css({
        overflowY: "scroll"
      });
    }
  };
  this.onDestroy = function () {
    removeHandlers();
  };
}, _ => {
  ScrollController.VIEW_CHANGE = "smooth_view_change";
  ScrollController.BOTTOM = "smooth_bottom";
  ScrollController.TOP = "smooth_top";
  ScrollController.LERP = Device.mobile && !Utils.query("roomqr") ? 0.5 : 0.1;
});
Class(function ScrollRenderManager(object, transitionShader, params) {
  Inherit(this, Component);
  const _this = this;
  var _mesh;
  var _controller;
  var _views;
  var _index1 = 0;
  var _index2 = 0;
  var _renderCount = 0;
  function onScrollControllerViewChange(event) {
    _this.events.fire(_this.VIEW_CHANGE, event);
  }
  function onScrollControllerBottom(event) {
    _this.events.fire(_this.BOTTOM, event);
  }
  function onScrollControllerTop(event) {
    _this.events.fire(_this.TOP, event);
  }
  this.VIEW_CHANGE = "ScrollControllerRenderManager_view_change";
  this.BOTTOM = "ScrollControllerRenderManager_bottom";
  this.TOP = "ScrollControllerRenderManager_top";
  this.initialize = function (object, transitionShader, params = {}) {
    _this.initClass(Shader, "ScreenQuad", {
      tMap: {
        value: null
      }
    });
    _this.transitionShader = transitionShader;
    (_mesh = new Mesh(World.QUAD, _this.transitionShader)).frustumCulled = false;
    object.add(_mesh);
    _controller = _this.initClass(ScrollController, params.container, params);
    _this.events.sub(_controller, ScrollController.VIEW_CHANGE, onScrollControllerViewChange);
    _this.events.sub(_controller, ScrollController.BOTTOM, onScrollControllerBottom);
    _this.events.sub(_controller, ScrollController.TOP, onScrollControllerTop);
    _this.controller = _controller;
    _this.pingPong = params.pingPong !== false;
  };
  this.render = function () {
    if (_views) {
      if (_index1 !== _controller.index1 || _index2 !== _controller.index2) {
        if (_views[_index1].rt) {
          _views[_index1].visible = false;
        }
        if (_views[_index2].rt) {
          _views[_index2].visible = false;
        }
        _index1 = _controller.index1;
        _index2 = _controller.index2;
        if (_views[_index1].rt) {
          _views[_index1].visible = true;
        }
        if (_views[_index2].rt && _controller.progress > 0) {
          _views[_index2].visible = true;
        }
      } else if (!_views[_index1].visible || !_views[_index2].visible) {
        if (_views[_index1].rt) {
          _views[_index1].visible = true;
        }
        if (_views[_index2].rt && _controller.progress > 0) {
          _views[_index2].visible = true;
        }
      }
      _this.transitionShader.set("tMap1", _views[_index1].rt ? _views[_index1] : null);
      _this.transitionShader.set("tMap2", _views[_index2].rt ? _views[_index2] : null);
      _this.transitionShader.set("uTransition", _controller.progress);
      if (_controller.progress != null) {
        _views[_index1].setScissor(0, 0, 1, Math.range(_controller.progress, 0, 1, 1, 0) * 1.3);
        _views[_index2].setScissor(0, 0, 1, Math.range(_controller.progress, 0, 1, 0, 1) * 1.3, true);
      }
      if (_this.pingPong) {
        if (((_renderCount = Math.abs(_renderCount - 1)) === 0 || _controller.progress < 0.01) && _views[_index1].rt) {
          _views[_index1].draw();
        }
        if (_renderCount === 1 && _views[_index2].rt && _controller.progress > 0) {
          _views[_index2].draw();
        }
      } else {
        if (_views[_index1].rt) {
          _views[_index1].draw();
        }
        if (_index1 !== _index2 && _controller.progress > 0 && _views[_index2].rt) {
          _views[_index2].draw();
        }
      }
    }
  };
  this.show = function (page) {
    _controller.show(page);
    (_views = page.views).forEach(v => {
      v.manualRender = true;
      if (v.scrollContainer) {
        v.scrollContainer.hide();
      }
      v.visible = false;
    });
  };
  this.hide = function (page) {
    _controller.hide(page);
  };
  if (object) {
    this.initialize(object, transitionShader, params);
  }
});
Class(function GameCenter() {
  Inherit(this, Component);
  let _socket;
  let _coords;
  let _this = this;
  let _id = Utils.timestamp();
  function getCoords() {
    if (!_this.useCoordinates) {
      _coords = [0, 0];
      return Promise.resolve();
    }
    let promise = Promise.create();
    navigator.geolocation.getCurrentPosition(data => {
      _coords = [data.coords.latitude, data.coords.longitude];
      _this.events.fire(_this.LOCATED);
      promise.resolve();
    }, error => {
      _this.events.fire(_this.LOCATION_ERROR);
    });
    return promise;
  }
  function connected() {
    _this.events.fire(_this.CONNECTED);
    _this.events.sub(_socket, "server_data", handleServerData);
    _this.flag("connected", true);
  }
  function handleServerData(event) {
    _this.events.fire(_this.SERVER_DATA, event);
  }
  this.userData = {};
  this.useCoordinates = false;
  this.ports = 1;
  this.maxServerConnections = 900;
  this.CONNECTED = "gamecenter_connect";
  this.DISCONNECTED = "gamecenter_disconnected";
  this.LOCATION_ERROR = "gamecenter_location_error";
  this.LOCATED = "gamecenter_located";
  this.DATA = "gamecenter_data";
  this.START_GAME = "gamecenter_start_game";
  this.END_GAME = "gamecenter_end_game";
  this.LOST_CONNECTION = "gamecenter_lost_connection";
  this.SERVER_DATA = "gamecenter_server_data";
  this.BROADCAST = "gamecenter_server_data";
  this.BLOCKED_ERROR = "gamecenter_blocked_error";
  this.connect = async function (server) {
    let port = typeof this.ports == "number" ? ":" + (7000 + Math.random(0, this.ports - 1)) : "";
    let connectTime = 0;
    await (async _ => {
      let promise = Promise.create();
      if (_socket) {
        _socket.close();
      }
      if (!(Date.now() - connectTime < 100)) {
        connectTime = Date.now();
        _this.server = server;
        _socket = new SocketConnection(server + port);
        _this.socket = _socket;
        _this.events.sub(_socket, SocketConnection.OPEN, _ => {
          promise.resolve();
          connected();
        });
        _this.events.sub(_socket, SocketConnection.BLOCKED, _ => {
          _this.events.fire(_this.BLOCKED_ERROR);
          AppState.set(_this.BLOCKED_ERROR, true);
          _this.BLOCKED = true;
        });
        _this.events.sub(_socket, SocketConnection.CLOSE, _ => {
          if (!_this.BLOCKED) {
            _this.flag("connected", false);
            _this.events.fire(_this.LOST_CONNECTION, {
              reconnected: _ => _this.wait("connected")
            });
          }
        });
        _this.events.sub(_socket, SocketConnection.ERROR, _ => {
          if (!_this.BLOCKED) {
            _this.flag("connected", false);
            _this.events.fire(_this.LOST_CONNECTION, {
              reconnected: _ => _this.wait("connected")
            });
          }
        });
        _this.events.sub(_socket, "broadcast", event => {
          console.log("receive broadcast", event);
          _this.events.fire(_this.BROADCAST, event);
        });
        return promise;
      }
    })();
    _this.flag("initialized", true);
  };
  this.locateUser = function () {
    getCoords();
  };
  this.findRoom = async function (type = "any", config) {
    await _this.wait("initialized");
    let promise = Promise.create();
    let find = function () {
      _this.roundTrip("findAny", {
        coords: _coords,
        type: type,
        forceNewRoom: config.forceNewRoom
      }, async data => {
        let room = new GameCenterRoom(data.id, _socket);
        if (type.includes("community")) {
          room.communityRoom();
        }
        try {
          await room.join(config);
          promise.resolve(room);
        } catch (error) {
          promise.reject();
        }
      });
    };
    if (_coords) {
      find();
    } else {
      getCoords().then(find);
    }
    return promise;
  };
  this.joinRoom = async function (id, config, watcher) {
    await _this.wait("initialized");
    try {
      let room = new GameCenterRoom(id, _socket);
      if (id.includes("community")) {
        room.communityRoom();
      }
      await room.join(config, watcher);
      return room;
    } catch (error) {
      throw "Couldn't join!";
    }
  };
  this.watchRoom = async function (id, watcher) {
    await _this.wait("initialized");
    try {
      let room = new GameCenterRoom(id, _socket);
      if (id.includes("community")) {
        room.communityRoom();
      }
      await room.watch(watcher);
      return room;
    } catch (error) {
      throw "Couldn't join!";
    }
  };
  this.findNearby = async function (type = "any") {
    await _this.wait("initialized");
    let promise = Promise.create();
    if (!this.useCoordinates) {
      throw "findNearby requires user coords";
    }
    let find = function () {
      _this.roundTrip("findNearby", {
        coords: _coords,
        type: type
      }, data => {
        promise.resolve(data);
      });
    };
    if (_coords) {
      find();
    } else {
      getCoords().then(find);
    }
    return promise;
  };
  this.roundTrip = function (evt, data, callback) {
    let receive = event => {
      _this.events.unsub(_socket, `${evt}_response`, receive);
      if (callback) {
        callback(event);
      }
    };
    _this.events.sub(_socket, `${evt}_response`, receive);
    _socket.send(evt, data);
  };
  this.sendData = function (data = {}) {
    if (_socket) {
      data.id = _id;
      _socket.send("server_data", data);
    }
  };
  this.broadcast = function (data = {}) {
    _socket.send("broadcast", data);
  };
  this.locateServer = function (roomId) {
    let promise = Promise.create();
    _this.roundTrip("locate_server", {
      roomId: roomId
    }, promise.resolve);
    return promise;
  };
  this.getRoomCount = async function (roomId) {
    let promise = Promise.create();
    _this.roundTrip("roomCount", {
      roomId: roomId
    }, promise.resolve);
    return promise;
  };
  this.get("coords", v => {
    _coords = v;
  });
  this.get("coords", _ => _coords);
}, "static");
Class(function GameCenter2() {
  Inherit(this, Component);
  let _socket;
  let _coords;
  let _this = this;
  let _id = Utils.timestamp();
  function getCoords() {
    if (!_this.useCoordinates) {
      _coords = [0, 0];
      return Promise.resolve();
    }
    let promise = Promise.create();
    navigator.geolocation.getCurrentPosition(data => {
      _coords = [data.coords.latitude, data.coords.longitude];
      _this.events.fire(_this.LOCATED);
      promise.resolve();
    }, error => {
      _this.events.fire(_this.LOCATION_ERROR);
    });
    return promise;
  }
  function connected() {
    _this.events.fire(_this.CONNECTED);
    _this.events.sub(_socket, "server_data", handleServerData);
    _this.flag("connected", true);
  }
  function handleServerData(event) {
    _this.events.fire(_this.SERVER_DATA, event);
  }
  this.userData = {};
  this.useCoordinates = false;
  this.ports = 1;
  this.maxServerConnections = 900;
  this.CONNECTED = "gamecenter2_connect";
  this.DISCONNECTED = "gamecenter2_disconnected";
  this.LOCATION_ERROR = "gamecenter2_location_error";
  this.LOCATED = "gamecenter2_located";
  this.DATA = "gamecenter2_data";
  this.START_GAME = "gamecenter2_start_game";
  this.END_GAME = "gamecenter2_end_game";
  this.LOST_CONNECTION = "gamecenter2_lost_connection";
  this.SERVER_DATA = "gamecenter2_server_data";
  this.BROADCAST = "gamecenter2_server_data";
  this.BLOCKED_ERROR = "gamecenter2_blocked_error";
  this.connect = async function (server) {
    let port = typeof this.ports == "number" ? ":" + (7100 + Math.random(0, this.ports - 1)) : "";
    let connectTime = 0;
    await (async _ => {
      let promise = Promise.create();
      if (_socket) {
        _socket.close();
      }
      if (!(Date.now() - connectTime < 100)) {
        connectTime = Date.now();
        _this.server = server;
        _socket = new SocketConnection2(server + port);
        _this.socket = _socket;
        _this.events.sub(_socket, SocketConnection2.OPEN, _ => {
          promise.resolve();
          connected();
        });
        _this.events.sub(_socket, SocketConnection2.BLOCKED, _ => {
          _this.events.fire(_this.BLOCKED_ERROR);
          AppState.set(_this.BLOCKED_ERROR, true);
          _this.BLOCKED = true;
        });
        _this.events.sub(_socket, SocketConnection2.CLOSE, _ => {
          if (!_this.BLOCKED) {
            _this.flag("connected", false);
            _this.events.fire(_this.LOST_CONNECTION, {
              reconnected: _ => _this.wait("connected")
            });
          }
        });
        _this.events.sub(_socket, SocketConnection2.ERROR, _ => {
          if (!_this.BLOCKED) {
            _this.flag("connected", false);
            _this.events.fire(_this.LOST_CONNECTION, {
              reconnected: _ => _this.wait("connected")
            });
          }
        });
        _this.events.sub(_socket, "broadcast", event => {
          console.log("receive broadcast", event);
          _this.events.fire(_this.BROADCAST, event);
        });
        return promise;
      }
    })();
    _this.flag("initialized", true);
  };
  this.locateUser = function () {
    getCoords();
  };
  this.findRoom = async function (type = "any", config) {
    await _this.wait("initialized");
    let promise = Promise.create();
    let find = function () {
      _this.roundTrip("findAny", {
        coords: _coords,
        type: type,
        forceNewRoom: config.forceNewRoom
      }, async data => {
        let room = new GameCenterRoom2(data.id, _socket);
        if (type.includes("community")) {
          room.communityRoom();
        }
        try {
          await room.join(config);
          promise.resolve(room);
        } catch (error) {
          promise.reject();
        }
      });
    };
    if (_coords) {
      find();
    } else {
      getCoords().then(find);
    }
    return promise;
  };
  this.joinRoom = async function (id, config, watcher) {
    await _this.wait("initialized");
    try {
      let room = new GameCenterRoom2(id, _socket);
      if (id.includes("community")) {
        room.communityRoom();
      }
      await room.join(config, watcher);
      return room;
    } catch (error) {
      throw "Couldn't join!";
    }
  };
  this.watchRoom = async function (id, watcher) {
    await _this.wait("initialized");
    try {
      let room = new GameCenterRoom2(id, _socket);
      if (id.includes("community")) {
        room.communityRoom();
      }
      await room.watch(watcher);
      return room;
    } catch (error) {
      throw "Couldn't join!";
    }
  };
  this.findNearby = async function (type = "any") {
    await _this.wait("initialized");
    let promise = Promise.create();
    if (!this.useCoordinates) {
      throw "findNearby requires user coords";
    }
    let find = function () {
      _this.roundTrip("findNearby", {
        coords: _coords,
        type: type
      }, data => {
        promise.resolve(data);
      });
    };
    if (_coords) {
      find();
    } else {
      getCoords().then(find);
    }
    return promise;
  };
  this.roundTrip = function (evt, data, callback) {
    let receive = event => {
      _this.events.unsub(_socket, `${evt}_response`, receive);
      if (callback) {
        callback(event);
      }
    };
    _this.events.sub(_socket, `${evt}_response`, receive);
    _socket.send(evt, data);
  };
  this.sendData = function (data = {}) {
    if (_socket) {
      data.id = _id;
      _socket.send("server_data", data);
    }
  };
  this.broadcast = function (data = {}) {
    _socket.send("broadcast", data);
  };
  this.locateServer = function (roomId) {
    let promise = Promise.create();
    _this.roundTrip("locate_server", {
      roomId: roomId
    }, promise.resolve);
    return promise;
  };
  this.getRoomCount = async function (roomId) {
    let promise = Promise.create();
    _this.roundTrip("roomCount", {
      roomId: roomId
    }, promise.resolve);
    return promise;
  };
  this.get("coords", v => {
    _coords = v;
  });
  this.get("coords", _ => _coords);
}, "static");
Class(function GameCenterPlayer(_id, _socket, _data, _initiator, _community) {
  Inherit(this, Component);
  var _this = this;
  var _evt = {
    target: _this,
    id: _id
  };
  var _results = [];
  var _messages = {};
  var _lastMessage = Render.TIME;
  function sendPing() {
    if (_results.length >= 3) {
      return;
    }
    let message = {
      _ping: true
    };
    message.id = Utils.timestamp();
    message.outTime = Date.now();
    message.to = _id;
    message.from = GameCenter.GCID;
    _messages[message.id] = message;
    _this.emit(message);
  }
  function handlePing(data) {
    if (_messages[data.id]) {
      let difference = Date.now() - data.inTime;
      _results.unshift(difference);
      _this.offset = difference;
      if (_results.length < 3) {
        sendPing();
      } else {
        (function calculate() {
          _this.flag("ready", true);
          _this.events.fire(Events.READY);
          if (_results.length > 3) {
            _results = _results.slice(0, 3);
          }
          _results.sort((a, b) => a - b);
          _this.offset = _results[1];
        })();
      }
    } else {
      data.inTime = Date.now();
      _this.emit(data);
    }
  }
  function onMessage(data) {
    if (!data.to || data.to == GameCenter.GCID) {
      _this.ping = Render.TIME - _lastMessage;
      _lastMessage = Render.TIME;
      if (data._ping) {
        return handlePing(data);
      }
      _evt.player = _this;
      _evt.data = data;
      _this.events.fire(GameCenter.DATA, _evt);
    }
  }
  function ready(event) {
    if (!_this.connection.isNull && !_this.parent.flag("watcher")) {
      if (event.socket) {
        _this.events.fire(GameCenterPlayer.FALLBACK_SOCKET);
      }
      _this.delayedCall(() => {
        sendPing();
      }, 10);
    }
  }
  this.connection = _this.initClass(_community ? GameCenterNull : GameCenterRTC, _id, _socket, _initiator, _this);
  this.id = _id;
  this.data = _data;
  this.offset = 0;
  this.ping = 0;
  (function addListeners() {
    if (!_this.connection.isNull) {
      _this.events.sub(_this.connection, Events.READY, ready);
      _this.events.bubble(_this.connection, Events.ERROR);
      _this.connection.onMessage = onMessage;
    }
  })();
  this.onMessage = onMessage;
  this.emit = function (data) {
    _this.connection.emit(data.length ? data : JSON.stringify(data));
  };
  this.disconnect = function () {
    _this.connection.close();
    _this.events.fire(GameCenter.DISCONNECTED);
  };
  this.connected = function () {
    return _this.wait("ready");
  };
  this.sever = function () {
    _this.videos?.forEach(v => v.destroy());
  };
}, _ => {
  GameCenterPlayer.UPDATE_DATA = "gcp_update_data";
  GameCenterPlayer.FALLBACK_SOCKET = "gcp_fallback_socket";
});
Class(function GameCenterPlayer2(_id, _socket, _data, _initiator, _community) {
  Inherit(this, Component);
  var _this = this;
  var _evt = {
    target: _this,
    id: _id
  };
  var _results = [];
  var _messages = {};
  var _lastMessage = Render.TIME;
  function sendPing() {
    if (_results.length >= 3) {
      return;
    }
    let message = {
      _ping: true
    };
    message.id = Utils.timestamp();
    message.outTime = Date.now();
    message.to = _id;
    message.from = GameCenter2.GCID;
    _messages[message.id] = message;
    _this.emit(message);
  }
  function handlePing(data) {
    if (_messages[data.id]) {
      let difference = Date.now() - data.inTime;
      _results.unshift(difference);
      _this.offset = difference;
      if (_results.length < 3) {
        sendPing();
      } else {
        (function calculate() {
          _this.flag("ready", true);
          _this.events.fire(Events.READY);
          if (_results.length > 3) {
            _results = _results.slice(0, 3);
          }
          _results.sort((a, b) => a - b);
          _this.offset = _results[1];
        })();
      }
    } else {
      data.inTime = Date.now();
      _this.emit(data);
    }
  }
  function onMessage(data) {
    if (!data.to || data.to == GameCenter2.GCID) {
      _this.ping = Render.TIME - _lastMessage;
      _lastMessage = Render.TIME;
      if (data._ping) {
        return handlePing(data);
      }
      _evt.player = _this;
      _evt.data = data;
      _this.events.fire(GameCenter2.DATA, _evt);
    }
  }
  function ready(event) {
    if (!_this.connection.isNull && !_this.parent.flag("watcher")) {
      if (event.socket) {
        _this.events.fire(GameCenterPlayer2.FALLBACK_SOCKET);
      }
      _this.delayedCall(() => {
        sendPing();
      }, 10);
    }
  }
  this.connection = _this.initClass(_community ? GameCenterNull2 : GameCenterRTC2, _id, _socket, _initiator, _this);
  this.id = _id;
  this.data = _data;
  this.offset = 0;
  this.ping = 0;
  (function addListeners() {
    if (!_this.connection.isNull) {
      _this.events.sub(_this.connection, Events.READY, ready);
      _this.events.bubble(_this.connection, Events.ERROR);
      _this.connection.onMessage = onMessage;
    }
  })();
  this.onMessage = onMessage;
  this.emit = function (data) {
    _this.connection.emit(data.length ? data : JSON.stringify(data));
  };
  this.disconnect = function () {
    _this.connection.close();
    _this.events.fire(GameCenter2.DISCONNECTED);
  };
  this.connected = function () {
    return _this.wait("ready");
  };
  this.sever = function () {
    _this.videos?.forEach(v => v.destroy());
  };
}, _ => {
  GameCenterPlayer2.UPDATE_DATA = "gcp2_update_data";
  GameCenterPlayer2.FALLBACK_SOCKET = "gcp2_fallback_socket";
});
Class(function GameCenterUser(_socket, _community) {
  Inherit(this, Component);
  this.connection = new (_community ? GameCenterSocket : GameCenterNull)(_socket);
  this.me = true;
  this.data = GameCenter.userData;
  this.id = GameCenter.GCID;
  this.disconnect = function () {};
});
Class(function GameCenterUser2(_socket, _community) {
  Inherit(this, Component);
  this.connection = new (_community ? GameCenterSocket2 : GameCenterNull2)(_socket);
  this.me = true;
  this.data = GameCenter2.userData;
  this.id = GameCenter2.GCID;
  this.disconnect = function () {};
});
Class(function GameCenterConnection() {
  Inherit(this, Component);
  this.establish = function () {};
  this.emit = function () {};
  this.wsData = function () {};
});
Class(function GameCenterConnection2() {
  Inherit(this, Component);
  this.establish = function () {};
  this.emit = function () {};
  this.wsData = function () {};
});
Class(function GameCenterNull() {
  const prototype = GameCenterNull.prototype;
  if (prototype.establish === undefined) {
    prototype.isNull = true;
    prototype.establish = function () {};
    prototype.emit = function () {};
    prototype.wsData = function () {};
    prototype.close = function () {};
  }
});
Class(function GameCenterNull2() {
  const prototype = GameCenterNull2.prototype;
  if (prototype.establish === undefined) {
    prototype.isNull = true;
    prototype.establish = function () {};
    prototype.emit = function () {};
    prototype.wsData = function () {};
    prototype.close = function () {};
  }
});
Class(function GameCenterRTC(_id, _socket, _initiator, _parent) {
  Inherit(this, Component);
  var _peer;
  var _data;
  var _fallbackSocket;
  var _timeout;
  var _this = this;
  function fallbackToSocket() {
    clearTimeout(_timeout);
    _socket.send("ws_data", {
      from: GameCenter.GCID,
      fallbackToSocket: true
    });
    _fallbackSocket = true;
    _this.events.fire(Events.READY, {
      socket: true
    });
  }
  function sendNegotiation(type, sdp) {
    let data = {
      to: _id,
      type: type,
      sdp: sdp
    };
    _socket.send("establish_rtc", data);
  }
  function dataMessage(event) {
    if (_this.onMessage) {
      _this.onMessage(JSON.parse(event.data));
    }
  }
  function dataOpen(event) {
    _this.events.fire(Events.READY);
  }
  function dataClose(event) {
    clearTimeout(_timeout);
    _this.events.fire(Events.ERROR, {
      gcID: _id
    });
  }
  function dataError(event) {
    _this.events.fire(Events.ERROR, {
      gcID: _id
    });
  }
  (function initPeerConnection() {
    _peer = new RTCPeerConnection({
      iceServers: [{
        urls: "stun:stun.l.google.com:19302"
      }]
    });
    _timeout = _this.delayedCall(fallbackToSocket, 7000);
    _peer.onicecandidate = event => {
      if (_peer && event && event.candidate) {
        sendNegotiation("candidate", event.candidate);
      }
    };
    (_data = _peer.createDataChannel("gamecenter", {
      ordered: false,
      negotiated: true,
      id: 7
    })).onmessage = dataMessage;
    _data.onopen = dataOpen;
    _data.onclose = dataClose;
    _data.onerror = dataError;
    _peer.ondatachannel = event => {
      event.channel.onmessage = dataMessage;
      event.channel.onclose = dataClose;
      event.channel.onerror = dataError;
    };
    _peer.onconnectionstatechange = event => {
      switch (_peer.iceConnectionState) {
        case "connected":
          _this.flag("connected", true);
          clearTimeout(_timeout);
          break;
        case "disconnected":
          _this.flag("connected", false);
      }
    };
    _peer.oniceconnectionstatechange = event => {
      if (_peer.iceConnectionState == "failed") {
        fallbackToSocket();
      }
    };
  })();
  if (_initiator) {
    (async function initConnection() {
      let sdp = await _peer.createOffer();
      _peer.setLocalDescription(sdp);
      sendNegotiation("offer", sdp);
    })();
  }
  this.establish = function (data) {
    if (_peer) {
      switch (data.type) {
        case "candidate":
          (function processIce(iceCandidate) {
            if (!_this.flag("connected")) {
              try {
                _peer.addIceCandidate(new RTCIceCandidate(iceCandidate));
              } catch (error) {
                _this.events.fire(Events.ERROR, {
                  gcID: _id
                });
              }
            }
          })(data.sdp);
          break;
        case "offer":
          (async function processOffer(offer) {
            if (!_this.flag("connected")) {
              try {
                await _peer.setRemoteDescription(new RTCSessionDescription(offer));
                let sdp = await _peer.createAnswer();
                _peer.setLocalDescription(sdp).catch(error => _this.events.fire(Events.ERROR, {
                  gcID: _id
                }));
                sendNegotiation("answer", sdp);
              } catch (error) {}
            }
          })(data.sdp);
          break;
        case "answer":
          (async function processAnswer(answer) {
            if (!_this.flag("connected")) {
              try {
                await _peer.setRemoteDescription(new RTCSessionDescription(answer));
              } catch (error) {
                _this.events.fire(Events.ERROR, {
                  gcID: _id
                });
              }
              return true;
            }
          })(data.sdp);
      }
    }
  };
  this.emit = function (data) {
    if (typeof data != "string") {
      data = JSON.stringify(data);
    }
    if (_fallbackSocket) {
      _socket.sendBinary(data);
    } else {
      if (_data && _data.readyState != "open") {
        return;
      }
      try {
        if (_data) {
          _data.send(data);
        }
      } catch (error) {}
    }
  };
  this.wsData = function (data) {
    if (data.fallbackToSocket) {
      _fallbackSocket = true;
      _this.events.fire(Events.READY);
      return;
    }
    if (_this.onMessage) {
      _this.onMessage(data);
    }
  };
  this.close = function () {
    if (_peer) {
      _peer.close();
      _peer.onconnectionstatechange = null;
      _peer.ondatachannel = null;
      _peer.oniceconnectionstatechange = null;
      _peer.onicecandidate = null;
      _peer = null;
      clearTimeout(_timeout);
    }
  };
});
Class(function GameCenterRTC2(_id, _socket, _initiator, _parent) {
  Inherit(this, Component);
  var _peer;
  var _data;
  var _fallbackSocket;
  var _timeout;
  var _this = this;
  function fallbackToSocket() {
    clearTimeout(_timeout);
    _socket.send("ws_data", {
      from: GameCenter2.GCID,
      fallbackToSocket: true
    });
    _fallbackSocket = true;
    _this.events.fire(Events.READY, {
      socket: true
    });
  }
  function sendNegotiation(type, sdp) {
    let data = {
      to: _id,
      type: type,
      sdp: sdp
    };
    _socket.send("establish_rtc", data);
  }
  function dataMessage(event) {
    if (_this.onMessage) {
      _this.onMessage(JSON.parse(event.data));
    }
  }
  function dataOpen(event) {
    _this.events.fire(Events.READY);
  }
  function dataClose(event) {
    clearTimeout(_timeout);
    _this.events.fire(Events.ERROR, {
      gcID: _id
    });
  }
  function dataError(event) {
    _this.events.fire(Events.ERROR, {
      gcID: _id
    });
  }
  (function initPeerConnection() {
    _peer = new RTCPeerConnection({
      iceServers: [{
        urls: "stun:stun.l.google.com:19302"
      }]
    });
    _timeout = _this.delayedCall(fallbackToSocket, 7000);
    _peer.onicecandidate = event => {
      if (_peer && event && event.candidate) {
        sendNegotiation("candidate", event.candidate);
      }
    };
    (_data = _peer.createDataChannel("gamecenter", {
      ordered: false,
      negotiated: true,
      id: 7
    })).onmessage = dataMessage;
    _data.onopen = dataOpen;
    _data.onclose = dataClose;
    _data.onerror = dataError;
    _peer.ondatachannel = event => {
      event.channel.onmessage = dataMessage;
      event.channel.onclose = dataClose;
      event.channel.onerror = dataError;
    };
    _peer.onconnectionstatechange = event => {
      switch (_peer.iceConnectionState) {
        case "connected":
          _this.flag("connected", true);
          clearTimeout(_timeout);
          break;
        case "disconnected":
          _this.flag("connected", false);
      }
    };
    _peer.oniceconnectionstatechange = event => {
      if (_peer.iceConnectionState == "failed") {
        fallbackToSocket();
      }
    };
  })();
  if (_initiator) {
    (async function initConnection() {
      let sdp = await _peer.createOffer();
      _peer.setLocalDescription(sdp);
      sendNegotiation("offer", sdp);
    })();
  }
  this.establish = function (data) {
    if (_peer) {
      switch (data.type) {
        case "candidate":
          (function processIce(iceCandidate) {
            if (!_this.flag("connected")) {
              try {
                _peer.addIceCandidate(new RTCIceCandidate(iceCandidate));
              } catch (error) {
                _this.events.fire(Events.ERROR, {
                  gcID: _id
                });
              }
            }
          })(data.sdp);
          break;
        case "offer":
          (async function processOffer(offer) {
            if (!_this.flag("connected")) {
              try {
                await _peer.setRemoteDescription(new RTCSessionDescription(offer));
                let sdp = await _peer.createAnswer();
                _peer.setLocalDescription(sdp).catch(error => _this.events.fire(Events.ERROR, {
                  gcID: _id
                }));
                sendNegotiation("answer", sdp);
              } catch (error) {}
            }
          })(data.sdp);
          break;
        case "answer":
          (async function processAnswer(answer) {
            if (!_this.flag("connected")) {
              try {
                await _peer.setRemoteDescription(new RTCSessionDescription(answer));
              } catch (error) {
                _this.events.fire(Events.ERROR, {
                  gcID: _id
                });
              }
              return true;
            }
          })(data.sdp);
      }
    }
  };
  this.emit = function (data) {
    if (typeof data != "string") {
      data = JSON.stringify(data);
    }
    if (_fallbackSocket) {
      _socket.sendBinary(data);
    } else {
      if (_data && _data.readyState != "open") {
        return;
      }
      try {
        if (_data) {
          _data.send(data);
        }
      } catch (error) {}
    }
  };
  this.wsData = function (data) {
    if (data.fallbackToSocket) {
      _fallbackSocket = true;
      _this.events.fire(Events.READY);
      return;
    }
    if (_this.onMessage) {
      _this.onMessage(data);
    }
  };
  this.close = function () {
    if (_peer) {
      _peer.close();
      _peer.onconnectionstatechange = null;
      _peer.ondatachannel = null;
      _peer.oniceconnectionstatechange = null;
      _peer.onicecandidate = null;
      _peer = null;
      clearTimeout(_timeout);
    }
  };
});
Class(function GameCenterSocket(_socket) {
  Inherit(this, Component);
  this.emit = function (data = {}) {
    _socket.sendBinary(data);
  };
});
Class(function GameCenterSocket2(_socket) {
  Inherit(this, Component);
  this.emit = function (data = {}) {
    _socket.sendBinary(data);
  };
});
Class(function GameCenterRoom(_id, _socket) {
  Inherit(this, Component);
  const _this = this;
  var _aliveTimer;
  var _fallbackSocket;
  var _roomConfig;
  this.id = _id;
  this.host = false;
  this.players = [];
  this.socket = _socket;
  var _waiting = {};
  var _pending = [];
  var _playerMap = new Map();
  var _players = _this.players;
  function handlePlayers(players) {
    let player;
    players.forEach((obj, i) => {
      if (obj.id == GameCenter.GCID) {
        player = new GameCenterUser(_socket, _this.isCommunity);
      } else {
        player = _playerMap.get(obj.id);
        if (!player) {
          player = createPlayer(obj.id, obj.data);
          _playerMap.set(obj.id, player);
        }
      }
      _players[i] = player;
    });
  }
  function createPlayer(id, data, init) {
    if (data.data) {
      data = data.data;
    }
    let player = _this.initClass(GameCenterPlayer, id, _socket, data, init, _this.isCommunity);
    _this.events.sub(player, GameCenter.DATA, playerData);
    _this.events.sub(player, Events.ERROR, playerDisconnect);
    _this.events.sub(player, GameCenterPlayer.FALLBACK_SOCKET, fallbackSocket);
    _this.events.sub(player, Events.READY, async () => {
      await defer();
      _this.events.fire(GameCenterRoom.PLAYER_READY, {
        player: player
      });
    });
    if (_waiting[id]) {
      _waiting[id].resolve(player);
    }
    return player;
  }
  function fallbackSocket() {
    _fallbackSocket = true;
  }
  function alive() {
    _socket.send("alive");
    if (Render.blurTime > 0 && Date.now() - Render.blurTime > (_roomConfig.timeoutDisconnect || 6000000)) {
      forceDisconnect();
      if (_this.leave) {
        _this.leave();
      }
    }
  }
  function requestInitialState() {
    if (_this.events) {
      try {
        _socket.send("request_state");
      } catch (error) {
        setTimeout(requestInitialState, 50);
      }
    }
  }
  function addListeners() {
    _this.events.sub(_socket, "player_disconnect", playerDisconnect);
    _this.events.sub(_socket, "become_host", becomeHost);
    _this.events.sub(_socket, "open_connection", openConnection);
    _this.events.sub(_socket, "establish_rtc", establishRTC);
    _this.events.sub(_socket, "ws_data", websocketData);
    _this.events.sub(_socket, "promote_watcher", promoteWatcher);
    _this.events.sub(_socket, "rebroadcast_players", rebroadcastPlayers);
    _this.events.sub(_socket, "start_game", startGame);
    _this.events.sub(_socket, "end_game", endGame);
    _this.events.sub(_socket, "force_disconnect", forceDisconnect);
    _this.events.sub(_socket, "update_user_data", updateUserData);
    _this.events.sub(_socket, "pin", handlePin);
    _this.events.sub(_socket, "unpin", handleUnpin);
    _this.events.sub(GameCenter.LOST_CONNECTION, closeRoom);
    _this.events.sub(_socket, SocketConnection.BINARY, communityData);
  }
  function updateUserData({
    data: data
  }) {
    _players.forEach(player => {
      if (player.id == data.gcID) {
        player.data = data.data;
        if (player.data.data) {
          player.data = player.data.data;
        }
        player.events.fire(GameCenterPlayer.UPDATE_DATA, {
          player: player,
          data: player.data
        });
      }
    });
  }
  function forceDisconnect(event) {
    _this.events.fire(GameCenterRoom.ERROR);
  }
  function closeRoom() {
    _this.destroy();
  }
  function startGame(event) {
    _this.events.fire(GameCenter.START_GAME, event);
    _this.playing = true;
  }
  function endGame(event) {
    _this.events.fire(GameCenter.END_GAME, event);
    _this.playing = false;
  }
  function establishRTC(event) {
    let found = false;
    _players.forEach(player => {
      if (player.id == event.from) {
        found = true;
        player.connection.establish(event);
      }
    });
    if (!found) {
      let player = createPlayer(event.from, event.data);
      _players.push(player);
      _playerMap.set(event.gcID, player);
      player.connection.establish(event);
    }
  }
  function playerDisconnect(event) {
    let toRemove;
    _playerMap.delete(event.gcID);
    _players.forEach(player => {
      if (player.id == event.gcID) {
        player.disconnect();
        toRemove = player;
        _this.events.fire(GameCenterRoom.PLAYER_DISCONNECT, {
          player: player
        });
        player.destroy();
      }
    });
    if (toRemove) {
      _players.remove(toRemove);
    }
  }
  function becomeHost(event) {
    _this.host = true;
    _this.events.fire(GameCenterRoom.BECOME_HOST);
  }
  function rebroadcastPlayers({
    data: data
  }) {
    data.forEach(obj => {
      if (obj.id != GameCenter.GCID) {
        obj.gcID = obj.id;
        openConnection(obj);
      }
    });
  }
  function openConnection(event) {
    if (_playerMap.has(event.gcID)) {
      return;
    }
    let player = createPlayer(event.gcID, event.data, true);
    _playerMap.set(event.gcID, player);
    _players.push(player);
    _this.events.fire(GameCenterRoom.PLAYER_JOIN, {
      player: player
    });
  }
  function playerData(event) {
    _this.events.fire(GameCenter.DATA, event);
  }
  function websocketData(event) {
    let player = _playerMap.get(event.from);
    if (player) {
      player.connection.wsData(event);
    }
  }
  function promoteWatcher() {
    if (_this.flag("canPromote")) {
      _this.join();
      _this.events.fire(GameCenterRoom.PROMOTED);
    }
  }
  function communityData({
    data: data
  }) {
    _pending.length = 0;
    for (let index = data.length - 1; index > -1; index--) {
      let obj = data[index];
      let player = _playerMap.get(obj.from);
      if (player && !_pending.includes(obj.from)) {
        player.onMessage(obj);
        _pending.push(obj.from);
      }
    }
  }
  function handlePin(error) {
    let player;
    _players.forEach(p => {
      if (p.id == error.message.playerId) {
        player = p;
      }
    });
    _this.events.fire(GameCenterRoom.PIN, {
      message: error.message,
      player: player
    });
  }
  function handleUnpin(error) {
    let player;
    _players.forEach(p => {
      if (p.id == error.message.playerId) {
        player = p;
      }
    });
    _this.events.fire(GameCenterRoom.UNPIN, {
      message: error.message,
      player: player
    });
  }
  this.onDestroy = function () {
    if (this.leave) {
      this.leave();
    }
  };
  this.updateUserData = function (data = GameCenter.userData) {
    GameCenter.userData = data;
    if (GameCenter.GCID) {
      _socket.send("update_user_data", {
        gcID: GameCenter.GCID,
        data: data
      });
    }
  };
  this.create = function (type, data = {}) {
    _this.host = true;
    GameCenter.roundTrip("create", {
      id: _id,
      coords: GameCenter.coords,
      type: type,
      MAX_IN_ROOM: data.maxInRoom,
      TIMEOUT_DISCONNECT: data.timeoutDisconnect
    }, _this.join);
  };
  this.join = function (data = {}) {
    if (_this.flag("joined")) {
      return Promise.resolve();
    }
    _this.flag("joined", true);
    _this.flag("watching", false);
    let promise = Promise.create();
    if ((_roomConfig = data).timeoutDisconnect > 0) {
      _roomConfig.timeoutDisconnect = Math.max(_roomConfig.timeoutDisconnect, 5000);
    }
    GameCenter.roundTrip("join", {
      id: _id,
      user: GameCenter.userData,
      MAX_IN_ROOM: data.maxInRoom,
      TIMEOUT_DISCONNECT: data.timeoutDisconnect,
      type: data.type
    }, event => {
      if (!event.success) {
        return promise.reject();
      }
      if (event.host) {
        _this.host = true;
      }
      GameCenter.GCID = event.myID;
      handlePlayers(event.players);
      addListeners();
      _aliveTimer = setInterval(alive, 4000);
      promise.resolve();
      setTimeout(requestInitialState, 500);
    });
    return promise;
  };
  this.watch = function (canPromote) {
    let promise = Promise.create();
    _this.flag("canPromote", canPromote);
    _this.flag("watching", true);
    GameCenter.roundTrip("watch", {
      id: _id,
      user: GameCenter.userData
    }, event => {
      if (!event.success) {
        return promise.reject();
      }
      GameCenter.GCID = event.myID;
      handlePlayers(event.players);
      addListeners();
      promise.resolve();
    });
    return promise;
  };
  this.leave = function () {
    _this.leave = null;
    clearTimeout(_aliveTimer);
    _this.flag("joined", false);
    _players.forEach(player => player.disconnect());
    GameCenter.roundTrip("leave", {
      id: _id,
      user: GameCenter.userData
    });
    _this.destroy();
  };
  this.broadcast = function (data) {
    if (_players.length && !_this.flag("watching")) {
      data.from = GameCenter.GCID;
      if (!_fallbackSocket && !_this.isCommunity) {
        data = JSON.stringify(data);
      }
      for (let index = 0; index < _players.length; index++) {
        _players[index].connection.emit(data);
      }
    }
  };
  this.start = function (data) {
    if (_this.host) {
      _socket.send("start_game", data);
    }
  };
  this.end = function (data) {
    if (_this.host) {
      _socket.send("end_game", data);
    }
  };
  this.pin = function (data, timeInSeconds = 5) {
    data.playerId = GameCenter.GCID;
    _socket.send("pin", {
      message: data,
      time: timeInSeconds,
      userData: GameCenter.userData,
      playerId: GameCenter.GCID
    });
  };
  this.unpin = function (data) {
    data.playerId = GameCenter.GCID;
    _socket.send("unpin", {
      playerId: GameCenter.GCID,
      message: data
    });
  };
  this.communityRoom = function () {
    _this.isCommunity = true;
  };
  this.waitForPlayer = function (id) {
    if (_playerMap.has(id)) {
      return _playerMap.get(id);
    } else {
      _waiting[id] = Promise.create();
      return _waiting[id];
    }
  };
  this.get("me", _ => {
    for (let index = 0; index < _players.length; index++) {
      let player = _players[index];
      if (player.me) {
        return player;
      }
    }
  });
  this.get("watcher", _ => _this.flag("watching"));
}, () => {
  GameCenterRoom.PLAYER_DISCONNECT = "gc_room_player_dc";
  GameCenterRoom.BECOME_HOST = "gc_become_host";
  GameCenterRoom.PLAYER_JOIN = "gc_player_join";
  GameCenterRoom.PLAYER_READY = "gc_player_ready";
  GameCenterRoom.PROMOTED = "gc_player_promoted";
  GameCenterRoom.ERROR = "gc_room_error";
  GameCenterRoom.PIN = "gc_room_pin";
  GameCenterRoom.UNPIN = "gc_room_unpin";
});
Class(function GameCenterRoom2(_id, _socket) {
  Inherit(this, Component);
  const _this = this;
  var _aliveTimer;
  var _fallbackSocket;
  var _roomConfig;
  this.id = _id;
  this.host = false;
  this.players = [];
  this.socket = _socket;
  var _waiting = {};
  var _pending = [];
  var _playerMap = new Map();
  var _players = _this.players;
  function handlePlayers(players) {
    let player;
    players.forEach((obj, i) => {
      if (obj.id == GameCenter2.GCID) {
        player = new GameCenterUser2(_socket, _this.isCommunity);
      } else {
        player = _playerMap.get(obj.id);
        if (!player) {
          player = createPlayer(obj.id, obj.data);
          _playerMap.set(obj.id, player);
        }
      }
      _players[i] = player;
    });
  }
  function createPlayer(id, data, init) {
    if (data.data) {
      data = data.data;
    }
    let player = _this.initClass(GameCenterPlayer2, id, _socket, data, init, _this.isCommunity);
    _this.events.sub(player, GameCenter2.DATA, playerData);
    _this.events.sub(player, Events.ERROR, playerDisconnect);
    _this.events.sub(player, GameCenterPlayer2.FALLBACK_SOCKET, fallbackSocket);
    _this.events.sub(player, Events.READY, async () => {
      await defer();
      _this.events.fire(GameCenterRoom2.PLAYER_READY, {
        player: player
      });
    });
    if (_waiting[id]) {
      _waiting[id].resolve(player);
    }
    return player;
  }
  function fallbackSocket() {
    _fallbackSocket = true;
  }
  function alive() {
    _socket.send("alive");
    if (Render.blurTime > 0 && Date.now() - Render.blurTime > (_roomConfig.timeoutDisconnect || 6000000)) {
      forceDisconnect();
      if (_this.leave) {
        _this.leave();
      }
    }
  }
  function requestInitialState() {
    if (_this.events) {
      try {
        _socket.send("request_state");
      } catch (error) {
        setTimeout(requestInitialState, 50);
      }
    }
  }
  function addListeners() {
    _this.events.sub(_socket, "player_disconnect", playerDisconnect);
    _this.events.sub(_socket, "become_host", becomeHost);
    _this.events.sub(_socket, "open_connection", openConnection);
    _this.events.sub(_socket, "establish_rtc", establishRTC);
    _this.events.sub(_socket, "ws_data", websocketData);
    _this.events.sub(_socket, "promote_watcher", promoteWatcher);
    _this.events.sub(_socket, "rebroadcast_players", rebroadcastPlayers);
    _this.events.sub(_socket, "start_game", startGame);
    _this.events.sub(_socket, "end_game", endGame);
    _this.events.sub(_socket, "force_disconnect", forceDisconnect);
    _this.events.sub(_socket, "update_user_data", updateUserData);
    _this.events.sub(_socket, "pin", handlePin);
    _this.events.sub(_socket, "unpin", handleUnpin);
    _this.events.sub(GameCenter2.LOST_CONNECTION, closeRoom);
    _this.events.sub(_socket, SocketConnection2.BINARY, communityData);
  }
  function updateUserData({
    data: data
  }) {
    _players.forEach(player => {
      if (player.id == data.gcID) {
        player.data = data.data;
        if (player.data.data) {
          player.data = player.data.data;
        }
        player.events.fire(GameCenterPlayer2.UPDATE_DATA, {
          player: player,
          data: player.data
        });
      }
    });
  }
  function forceDisconnect(event) {
    _this.events.fire(GameCenterRoom2.ERROR);
  }
  function closeRoom() {
    _this.destroy();
  }
  function startGame(event) {
    _this.events.fire(GameCenter2.START_GAME, event);
    _this.playing = true;
  }
  function endGame(event) {
    _this.events.fire(GameCenter2.END_GAME, event);
    _this.playing = false;
  }
  function establishRTC(event) {
    let found = false;
    _players.forEach(player => {
      if (player.id == event.from) {
        found = true;
        player.connection.establish(event);
      }
    });
    if (!found) {
      let player = createPlayer(event.from, event.data);
      _players.push(player);
      _playerMap.set(event.gcID, player);
      player.connection.establish(event);
    }
  }
  function playerDisconnect(event) {
    let toRemove;
    _playerMap.delete(event.gcID);
    _players.forEach(player => {
      if (player.id == event.gcID) {
        player.disconnect();
        toRemove = player;
        _this.events.fire(GameCenterRoom2.PLAYER_DISCONNECT, {
          player: player
        });
        player.destroy();
      }
    });
    if (toRemove) {
      _players.remove(toRemove);
    }
  }
  function becomeHost(event) {
    _this.host = true;
    _this.events.fire(GameCenterRoom2.BECOME_HOST);
  }
  function rebroadcastPlayers({
    data: data
  }) {
    data.forEach(obj => {
      if (obj.id != GameCenter2.GCID) {
        obj.gcID = obj.id;
        openConnection(obj);
      }
    });
  }
  function openConnection(event) {
    if (_playerMap.has(event.gcID)) {
      return;
    }
    let player = createPlayer(event.gcID, event.data, true);
    _playerMap.set(event.gcID, player);
    _players.push(player);
    _this.events.fire(GameCenterRoom2.PLAYER_JOIN, {
      player: player
    });
  }
  function playerData(event) {
    _this.events.fire(GameCenter2.DATA, event);
  }
  function websocketData(event) {
    let player = _playerMap.get(event.from);
    if (player) {
      player.connection.wsData(event);
    }
  }
  function promoteWatcher() {
    if (_this.flag("canPromote")) {
      _this.join();
      _this.events.fire(GameCenterRoom2.PROMOTED);
    }
  }
  function communityData({
    data: data
  }) {
    _pending.length = 0;
    for (let index = data.length - 1; index > -1; index--) {
      let obj = data[index];
      let player = _playerMap.get(obj.from);
      if (player && !_pending.includes(obj.from)) {
        player.onMessage(obj);
        _pending.push(obj.from);
      }
    }
  }
  function handlePin(error) {
    let player;
    _players.forEach(p => {
      if (p.id == error.message.playerId) {
        player = p;
      }
    });
    _this.events.fire(GameCenterRoom2.PIN, {
      message: error.message,
      player: player
    });
  }
  function handleUnpin(error) {
    let player;
    _players.forEach(p => {
      if (p.id == error.message.playerId) {
        player = p;
      }
    });
    _this.events.fire(GameCenterRoom2.UNPIN, {
      message: error.message,
      player: player
    });
  }
  this.onDestroy = function () {
    if (this.leave) {
      this.leave();
    }
  };
  this.updateUserData = function (data = GameCenter2.userData) {
    GameCenter2.userData = data;
    if (GameCenter2.GCID) {
      _socket.send("update_user_data", {
        gcID: GameCenter2.GCID,
        data: data
      });
    }
  };
  this.create = function (type, data = {}) {
    _this.host = true;
    GameCenter2.roundTrip("create", {
      id: _id,
      coords: GameCenter2.coords,
      type: type,
      MAX_IN_ROOM: data.maxInRoom,
      TIMEOUT_DISCONNECT: data.timeoutDisconnect
    }, _this.join);
  };
  this.join = function (data = {}) {
    if (_this.flag("joined")) {
      return Promise.resolve();
    }
    _this.flag("joined", true);
    _this.flag("watching", false);
    let promise = Promise.create();
    if ((_roomConfig = data).timeoutDisconnect > 0) {
      _roomConfig.timeoutDisconnect = Math.max(_roomConfig.timeoutDisconnect, 5000);
    }
    GameCenter2.roundTrip("join", {
      id: _id,
      user: GameCenter2.userData,
      MAX_IN_ROOM: data.maxInRoom,
      TIMEOUT_DISCONNECT: data.timeoutDisconnect,
      type: data.type
    }, event => {
      if (!event.success) {
        return promise.reject();
      }
      if (event.host) {
        _this.host = true;
      }
      GameCenter2.GCID = event.myID;
      handlePlayers(event.players);
      addListeners();
      _aliveTimer = setInterval(alive, 4000);
      promise.resolve();
      setTimeout(requestInitialState, 500);
    });
    return promise;
  };
  this.watch = function (canPromote) {
    let promise = Promise.create();
    _this.flag("canPromote", canPromote);
    _this.flag("watching", true);
    GameCenter2.roundTrip("watch", {
      id: _id,
      user: GameCenter2.userData
    }, event => {
      if (!event.success) {
        return promise.reject();
      }
      GameCenter2.GCID = event.myID;
      handlePlayers(event.players);
      addListeners();
      promise.resolve();
    });
    return promise;
  };
  this.leave = function () {
    _this.leave = null;
    clearTimeout(_aliveTimer);
    _this.flag("joined", false);
    _players.forEach(player => player.disconnect());
    GameCenter2.roundTrip("leave", {
      id: _id,
      user: GameCenter2.userData
    });
    _this.destroy();
  };
  this.broadcast = function (data) {
    if (_players.length && !_this.flag("watching")) {
      data.from = GameCenter2.GCID;
      if (!_fallbackSocket && !_this.isCommunity) {
        data = JSON.stringify(data);
      }
      for (let index = 0; index < _players.length; index++) {
        _players[index].connection.emit(data);
      }
    }
  };
  this.start = function (data) {
    if (_this.host) {
      _socket.send("start_game", data);
    }
  };
  this.end = function (data) {
    if (_this.host) {
      _socket.send("end_game", data);
    }
  };
  this.pin = function (data, timeInSeconds = 5) {
    data.playerId = GameCenter2.GCID;
    _socket.send("pin", {
      message: data,
      time: timeInSeconds,
      userData: GameCenter2.userData,
      playerId: GameCenter2.GCID
    });
  };
  this.unpin = function (data) {
    data.playerId = GameCenter2.GCID;
    _socket.send("unpin", {
      playerId: GameCenter2.GCID,
      message: data
    });
  };
  this.communityRoom = function () {
    _this.isCommunity = true;
  };
  this.waitForPlayer = function (id) {
    if (_playerMap.has(id)) {
      return _playerMap.get(id);
    } else {
      _waiting[id] = Promise.create();
      return _waiting[id];
    }
  };
  this.get("me", _ => {
    for (let index = 0; index < _players.length; index++) {
      let player = _players[index];
      if (player.me) {
        return player;
      }
    }
  });
  this.get("watcher", _ => _this.flag("watching"));
}, () => {
  GameCenterRoom2.PLAYER_DISCONNECT = "gc_room2_player_dc";
  GameCenterRoom2.BECOME_HOST = "gc2_become_host";
  GameCenterRoom2.PLAYER_JOIN = "gc2_player_join";
  GameCenterRoom2.PLAYER_READY = "gc2_player_ready";
  GameCenterRoom2.PROMOTED = "gc2_player_promoted";
  GameCenterRoom2.ERROR = "gc2_room_error";
  GameCenterRoom2.PIN = "gc2_room_pin";
  GameCenterRoom2.UNPIN = "gc2_room_unpin";
});
Module(function GenerateTube() {
  this.exports = function generate(numSides = 8, subdivisions = 50, openEnded = false) {
    let geom = new CylinderGeometry(1, 1, 1, numSides, subdivisions, openEnded);
    geom.applyMatrix(new Matrix4().makeRotationZ(Math.PI / 2));
    require("BufferToVertices").toVertices(geom);
    let tmpVec = new Vector2();
    let xPositions = [];
    let angles = [];
    let uvs = [];
    let vertices = geom.vertices;
    let faceVertexUvs = geom.faceVertexUvs[0];
    let indices = [];
    geom.faces.forEach((face, i) => {
      let {
        a: a,
        b: b,
        c: c
      } = face;
      let verts = [vertices[a], vertices[b], vertices[c]];
      let faceUvs = faceVertexUvs[i];
      verts.forEach((v, j) => {
        tmpVec.set(v.y, v.z).normalize();
        let angle = Math.atan2(tmpVec.y, tmpVec.x);
        angles.push(angle);
        xPositions.push(v.x);
        uvs.push(faceUvs[j].toArray());
        indices.push(Math.abs(Math.round(Math.range(v.x, -0.5, 0.5, 0, subdivisions - 1))));
      });
    });
    let posArray = new Float32Array(xPositions);
    let angleArray = new Float32Array(angles);
    let uvArray = new Float32Array(uvs.length * 2);
    for (let index = 0; index < posArray.length; index++) {
      let [u, v] = uvs[index];
      uvArray[index * 2 + 0] = u;
      uvArray[index * 2 + 1] = v;
    }
    let geometry = new Geometry();
    geometry.addAttribute("position", new GeometryAttribute(new Float32Array(posArray.length * 3), 3));
    geometry.addAttribute("angle", new GeometryAttribute(angleArray, 1));
    geometry.addAttribute("cIndex", new GeometryAttribute(new Float32Array(indices), 1));
    geometry.addAttribute("tuv", new GeometryAttribute(uvArray, 2));
    geometry.indexLookup = indices;
    geom.destroy();
    return geometry;
  };
});
Class(function GLA11y() {
  Inherit(this, Element);
  const _this = this;
  var $this;
  var _groups = [];
  var _links = [];
  function isVisible(group) {
    if (group.__glseoParent) {
      const seoHidden = !!group.__glseoParent.seoHidden;
      const hidden = !!group.__glseoParent.hidden;
      return !seoHidden && !hidden;
    }
    return group.seo.enabled && group.determineVisible();
  }
  function isDeleted(group) {
    if (group.__glseoParent) {
      return group.__glseoParent.deleted;
    } else {
      return group.deleted;
    }
  }
  function loop() {
    for (let index = _groups.length - 1; index > -1; index--) {
      let group = _groups[index];
      if (isDeleted(group)) {
        $this.removeChild(group.seo);
        return _groups.splice(index, 1);
      }
      if (isVisible(group)) {
        if (group.seo && group.seo.hidden) {
          group.seo.hidden = false;
          $this.add(group.seo);
        }
        seo = group.seo;
        Array.prototype.slice.call(seo.div.children).forEach(div => {
          let seo = div.hydraObject;
          let group = seo && seo.group;
          if (!seo || !group) {
            return;
          }
          let hidden = !group.determineVisible();
          if (hidden !== seo.hidden) {
            if (hidden) {
              seo.hide();
            } else {
              seo.show();
            }
            seo.hidden = hidden;
          }
        });
      } else if (group.seo && !group.seo.hidden) {
        group.seo.hidden = true;
        $this.removeChild(group.seo, true);
      }
    }
    var seo;
    for (let index = _links.length - 1; index > -1; index--) {
      let group = _links[index];
      if (isDeleted(group)) {
        $this.removeChild(group.seo);
        return _groups.splice(index, 1);
      }
      if (isVisible(group)) {
        if (group.seoHidden) {
          group.seoHidden = false;
          group.seoDOM.forEach(obj => obj.show());
        }
      } else if (!group.seoHidden) {
        group.seoHidden = true;
        group.seoDOM.forEach(obj => obj.hide());
      }
    }
  }
  function aLink($object, url, label, options = {}) {
    let seo = $("link", "a");
    seo.group = $object.group || $object;
    seo.attr("href", url === "#" ? url : Hydra.absolutePath(url));
    seo.text(label);
    seo.accessible();
    seo.div.onfocus = _ => $object._divFocus();
    seo.div.onblur = _ => $object._divBlur();
    seo.div.onclick = event => {
      event.preventDefault();
      $object._divSelect();
    };
    if (options.role) {
      seo.attr("role", options.role);
      seo.div.onkeydown = event => {
        switch (event.key) {
          case " ":
          case "Spacebar":
            event.preventDefault();
            event.stopPropagation();
            $object._divSelect();
        }
      };
    }
    return seo;
  }
  function findSeoParent($object, $suggestedParent) {
    let parent = $suggestedParent || ($object._3d ? $object.anchor && $object.anchor._parent ? $object.anchor : $object.group : $object)._parent;
    if ($object.parentSeo) {
      let parentSeo = $object.parentSeo;
      parent = parentSeo.group && parentSeo.group.seo ? parentSeo.group : parentSeo;
    }
    while (parent && !parent.seo) {
      if (parent.parentSeo) {
        parent = parent.parentSeo.group || parent.parentSeo;
      } else {
        if (parent.stageLayoutCapture?.parent?.$gluiObject) {
          return findSeoParent(parent.stageLayoutCapture.parent.$gluiObject);
        }
        parent = parent._parent;
      }
    }
    if (parent?.seo) {
      return parent;
    }
  }
  function getInsertBeforeNode($object, parent, sortOrder) {
    let before = null;
    if (!isNaN(sortOrder)) {
      sortOrder = +sortOrder;
      $object.seo.sortOrder = sortOrder;
      let divs = parent.seo.children();
      for (let index = 0; index < divs.length; ++index) {
        let div = divs[index];
        if (div.hydraObject.sortOrder > sortOrder) {
          before = div;
          break;
        }
      }
    }
    return before;
  }
  function addSortOrderProperty($object, parent, initialSortOrder = $object.seo.sortOrder) {
    let sortOrder = initialSortOrder;
    Object.defineProperty($object.seo, "sortOrder", {
      get: () => sortOrder,
      set(nextSortOrder) {
        if (nextSortOrder === sortOrder) {
          return;
        }
        sortOrder = nextSortOrder;
        let before = getInsertBeforeNode($object, parent, sortOrder);
        parent.seo.div.insertBefore($object.seo.div, before);
      }
    });
  }
  (async function () {
    window.GLSEO = _this;
    await Hydra.ready();
    (function initHTML() {
      ($this = _this.element).setZ(-1);
      Stage.add($this);
    })();
    HydraCSS.style(".GLA11y *", {
      position: "relative"
    });
  })();
  this.registerPage = function (group, name) {
    let topLevel = group;
    if (!(group = group instanceof GLUIObject ? group : group.group || group.scene || group).determineVisible && group.group) {
      group.determineVisible = group.group.determineVisible.bind(group.group);
    }
    if (!Global.PLAYGROUND) {
      World.ELEMENT.mouseEnabled(false);
    }
    topLevel.seo = group.seo = $(name);
    group.seo.hidden = true;
    group.seo.enabled = true;
    let remove = group.seo.remove.bind(group.seo);
    group.seo.remove = _ => {
      _groups.remove(group);
      remove();
    };
    _groups.push(group);
    _this.startRender(loop, 10);
  };
  this.setPageH1 = function (group, title) {
    let $h1 = group.seo.h1;
    if (!$h1) {
      $h1 = group.seo.create("title", "h1");
      group.seo.h1 = $h1;
      defer(() => {
        let el = $h1.div;
        el.parentNode.insertBefore(el, el.parentNode.firstChild);
      });
    }
    $h1.text(title);
  };
  this.registerPersist = function (group, name) {
    let topLevel = group;
    group = group instanceof GLUIObject ? group : group.group || group.scene || group;
    if (!Global.PLAYGROUND) {
      World.ELEMENT.mouseEnabled(false);
    }
    topLevel.seo = group.seo = $this.create(name);
  };
  this.link = function ($dom, group) {
    if ($dom instanceof HydraObject) {
      if (!(group = group.group || group.scene || group).seoDOM) {
        group.seoDOM = [];
      }
      group.seoDOM.push($dom);
      _links.push(group);
    }
    if ($dom instanceof GLUIObject) {
      $dom.seo = group.seo;
    }
  };
  this.textNode = function ($text, text, sortOrder) {
    let parent = findSeoParent($text);
    if (parent) {
      if ($text.seo) {
        $text.seo.text(text);
        $text.seo.accessible();
        if (!isNaN(sortOrder) && $text.seo.sortOrder !== +sortOrder) {
          let before = getInsertBeforeNode($text, parent, sortOrder);
          $text.seo.div.parentNode.insertBefore($text.seo.div, before);
        }
      } else {
        $text.seo = $("text");
        $text.seo.group = $text.group;
        $text.seo.text(text);
        $text.seo.accessible();
        let before = getInsertBeforeNode($text, parent, sortOrder);
        parent.seo.add($text.seo, before?.hydraObject);
        addSortOrderProperty($text, parent);
        $text.seo.aLink = function (url, options) {
          let index = Array.prototype.slice.call(parent.seo.div.children).indexOf($text.seo.div);
          let sortOrder = $text.seo.sortOrder;
          $text.seo.remove();
          $text.seo = aLink($text, url, text, options);
          parent.seo.div.insertBefore($text.seo.div, parent.seo.div.children[index]);
          addSortOrderProperty($text, parent, sortOrder);
        };
        $text.seo.unlink = function () {
          parent.seo.div.removeChild($text.seo.div);
          $text.seo.group = null;
          $text.seo = null;
        };
      }
    }
  };
  this.bindToPage = function (parent, child, name) {
    child.__glseoParent = parent;
    _this.registerPage(child, name);
  };
  this.objectNode = function ($object, $parent) {
    let parent = findSeoParent($object, $parent);
    if (parent) {
      if (!$object.seo) {
        $object.seo = {};
        $object.seo.group = $object.group || $object;
        $object.seo.aLink = function (url, label, options) {
          $object.seo = aLink($object, url, label, options);
          parent.seo.div.insertBefore($object.seo.div, getInsertBeforeNode($object, parent, options?.sortOrder));
          addSortOrderProperty($object, parent);
          $object.seo.unlink = function () {
            parent.seo.div.removeChild($object.seo.div);
            $object.seo.group = null;
            $object.seo = null;
          };
        };
      }
    }
  };
}, "static");
Class(function GLScreenProjection(_camera = World.CAMERA, _target = new Vector2()) {
  Inherit(this, Object3D);
  var _this = this;
  var _projection = new ScreenProjection(_camera);
  var _m0 = new Matrix4();
  var _m1 = new Matrix4();
  function loop() {
    _this.pos.set(_target.x, _target.y);
    _this.pos3D.copy(_projection.unproject(_this.pos));
    _this.group.updateMatrixWorld(true);
    _m0.copy(_camera.projectionMatrix);
    _m1.getInverse(_camera.matrixWorld);
    _this.matrix.multiplyMatrices(_m0, _m1);
    _this.uniforms.normalMatrix.value.copy(_camera.matrixWorld);
    _this.uniforms.modelMatrix.value.copy(_this.group.matrixWorld);
  }
  this.resolution = new Vector2();
  this.pos = new Vector2();
  this.pos3D = new Vector3();
  this.matrix = new Matrix4();
  this.uniforms = {
    projMatrix: {
      type: "m4",
      value: this.matrix
    },
    pos: {
      type: "v2",
      value: this.pos
    },
    pos3D: {
      type: "v3",
      value: this.pos3D
    },
    normalMatrix: {
      type: "m4",
      value: new Matrix4()
    },
    modelMatrix: {
      type: "m4",
      value: new Matrix4()
    }
  };
  this.set("camera", v => {
    _camera = v;
    _projection.camera = _camera;
  });
  this.set("target", v => {
    _target = v;
  });
  this.update = loop;
  this.start = function () {
    _this.startRender(loop);
  };
  this.stop = function () {
    _this.stopRender(loop);
  };
});
Class(function GLText({
  font: font,
  italic = false,
  bold = false,
  text: text,
  width = Infinity,
  align = "left",
  size = 1,
  direction = "ltr",
  letterSpacing = 0,
  lineHeight = 1,
  wordSpacing = 0,
  wordBreak = false,
  langBreak = false,
  paragraphSpacing = 1,
  indent = 0,
  color = new Color("#000000"),
  alpha = 1,
  shader = "DefaultText",
  customCompile = false
}) {
  const _this = this;
  var _override;
  var _promise = Promise.create();
  const config = GLText.FONT_CONFIG[font];
  function overrideParams() {
    if (GLText.overrideParams) {
      _override = {
        letterSpacing: letterSpacing,
        size: size,
        wordSpacing: wordSpacing,
        lineHeight: lineHeight
      };
      let obj = GLText.overrideParams({
        letterSpacing: letterSpacing,
        size: size,
        wordSpacing: wordSpacing,
        lineHeight: lineHeight
      });
      letterSpacing = obj.letterSpacing;
      size = obj.size;
      wordSpacing = obj.wordSpacing;
      lineHeight = obj.lineHeight;
    }
  }
  function resetOverride() {
    if (_override) {
      letterSpacing = _override.letterSpacing;
      size = _override.size;
      wordSpacing = _override.wordSpacing;
      lineHeight = _override.lineHeight;
    }
  }
  (function init() {
    overrideParams();
    _this.charLength = text.length;
    _this.text = new GLTextGeometry({
      font: font,
      italic: italic,
      bold: bold,
      text: text,
      width: width,
      align: align,
      direction: direction,
      wordSpacing: wordSpacing,
      letterSpacing: letterSpacing,
      paragraphSpacing: paragraphSpacing,
      size: size,
      lineHeight: lineHeight,
      wordBreak: wordBreak,
      langBreak: langBreak,
      config: config,
      indent: indent
    });
    _this.string = text;
    resetOverride();
    _this.text.loaded.then(({
      buffers: buffers,
      texture: texture,
      textureBold: textureBold,
      textureItalic: textureItalic,
      height: height,
      numLines: numLines
    }) => {
      _this.texture = texture;
      if (bold) {
        _this.textureBold = textureBold;
      }
      if (italic) {
        _this.textureItalic = textureItalic;
      }
      _this.shader = new Shader(shader, {
        tMap: {
          value: _this.texture,
          ignoreUIL: true
        },
        tMapBold: {
          value: _this.textureBold || Utils3D.getEmptyTexture(),
          ignoreUIL: true
        },
        tMapItalic: {
          value: _this.textureItalic || Utils3D.getEmptyTexture(),
          ignoreUIL: true
        },
        uColor: {
          value: color,
          ignoreUIL: true
        },
        uAlpha: {
          value: alpha,
          ignoreUIL: true
        },
        transparent: true,
        customCompile: Utils.uuid()
      });
      if (_this.onCreateShader) {
        _this.onCreateShader(_this.shader);
      }
      (function createGeometry(buffers) {
        _this.geometry = new Geometry();
        _this.geometry.addAttribute("position", new GeometryAttribute(buffers.position, 3));
        _this.geometry.addAttribute("uv", new GeometryAttribute(buffers.uv, 2));
        _this.geometry.addAttribute("local", new GeometryAttribute(buffers.local, 2));
        _this.geometry.addAttribute("animation", new GeometryAttribute(buffers.animation, 3));
        _this.geometry.addAttribute("weight", new GeometryAttribute(buffers.weight, 1));
        _this.geometry.setIndex(new GeometryAttribute(buffers.index, 1));
        _this.geometry.boundingBox = buffers.boundingBox;
        _this.geometry.boundingSphere = buffers.boundingSphere;
        _this.geometry.letterCount = buffers.letterCount + 1;
        _this.geometry.wordCount = buffers.wordCount + 1;
        _this.geometry.lineCount = buffers.lineCount + 1;
      })(buffers);
      _this.mesh = new Mesh(_this.geometry, _this.shader);
      _this.height = height;
      _promise.resolve();
    });
  })();
  if (font === undefined) {
    console.log(font, text);
  }
  this.destroy = function () {
    if (_this.mesh && _this.mesh.destroy) {
      _this.mesh.destroy();
    }
  };
  this.ready = this.loaded = function () {
    return _promise;
  };
  this.centerY = function () {
    _this.mesh.position.y = _this.height * 0.5;
    _this.needsCenterY = true;
  };
  this.bottomY = function () {
    _this.mesh.position.y = _this.height;
    _this.needsBottomY = true;
  };
  this.resize = function (options) {
    return this.setText(text, options);
  };
  this.tweenColor = function (c, time = 300, ease = "easeOutCubic") {
    if (c) {
      color.tween(c, time, ease);
    }
  };
  this.setColor = function (c) {
    if (c) {
      color.set(c);
    }
  };
  this.setText = function (txt, options) {
    if ((text != txt || !function match(options) {
      return !options || options.font == font && options.italic == italic && options.bold == bold && options.width == width && options.align == align && options.direction == direction && (!(options.wordSpacing > 0) || options.wordSpacing == wordSpacing) && options.letterSpacing == letterSpacing && options.paragraphSpacing == paragraphSpacing && options.size == size && options.indent == indent && options.lineHeight == lineHeight && (options.wordBreak !== true || !!options.wordBreak) && (options.wordBreak != 0 || !options.wordBreak);
    }(options)) && (text = txt)) {
      (function setVars(options) {
        font = options.font || font;
        bold = options.bold || bold;
        italic = options.italic || italic;
        width = options.width || width;
        align = options.align || align;
        wordSpacing = options.wordSpacing || wordSpacing;
        letterSpacing = options.letterSpacing || letterSpacing;
        paragraphSpacing = options.paragraphSpacing || paragraphSpacing;
        size = options.size || size;
        lineHeight = options.lineHeight || lineHeight;
        wordBreak = options.wordBreak || wordBreak;
        langBreak = options.langBreak || langBreak;
        direction = options.direction || direction;
        indent = options.indent || indent;
      })(options || {});
      overrideParams();
      _this.string = text;
      _this.charLength = text.length;
      _this.text = new GLTextGeometry({
        font: font,
        italic: italic,
        bold: bold,
        text: text,
        width: width,
        align: align,
        direction: direction,
        wordSpacing: wordSpacing,
        letterSpacing: letterSpacing,
        paragraphSpacing: paragraphSpacing,
        size: size,
        lineHeight: lineHeight,
        wordBreak: wordBreak,
        langBreak: langBreak,
        config: config,
        indent: indent
      });
      resetOverride();
      _promise = Promise.create();
      _this.text.loaded.then(({
        buffers: buffers,
        height: height
      }) => {
        (function updateGeometry(buffers) {
          _this.geometry.attributes.position.setArray(buffers.position);
          _this.geometry.attributes.uv.setArray(buffers.uv);
          _this.geometry.attributes.animation.setArray(buffers.animation);
          _this.geometry.attributes.weight.setArray(buffers.weight);
          _this.geometry.index = buffers.index;
          _this.geometry.indexNeedsUpdate = true;
          _this.geometry.boundingBox = buffers.boundingBox;
          _this.geometry.boundingSphere = buffers.boundingSphere;
          _this.geometry.letterCount = buffers.letterCount + 1;
          _this.geometry.wordCount = buffers.wordCount + 1;
          _this.geometry.lineCount = buffers.lineCount + 1;
        })(buffers);
        _this.height = height;
        if (_this.needsCenterY) {
          _this.centerY();
        }
        if (_this.needsBottomY) {
          _this.bottomY();
        }
        _promise.resolve();
      });
      return _promise;
    }
  };
  this.getData = function () {
    return {
      font: font,
      italic: italic,
      bold: bold,
      text: text,
      width: width,
      align: align,
      direction: direction,
      wordSpacing: wordSpacing,
      letterSpacing: letterSpacing,
      paragraphSpacing: paragraphSpacing,
      size: size,
      lineHeight: lineHeight,
      wordBreak: wordBreak,
      langBreak: langBreak,
      color: color,
      indent: indent
    };
  };
}, _ => {
  GLText.FONT_CONFIG = {};
});
Class(function GLTextGeometry({
  font: font,
  italic: italic,
  bold: bold,
  text: text,
  width = Infinity,
  align = "left",
  size = 1,
  direction = "ltr",
  letterSpacing = 0,
  paragraphSpacing = 1,
  indent = 0,
  lineHeight = 1.4,
  wordSpacing = 0,
  wordBreak = false,
  langBreak = false,
  config = {}
}) {
  let json;
  let texture;
  let glyphs;
  let bJson;
  let bTexture;
  let bGlyphs;
  let iJson;
  let iTexture;
  let iGlyphs;
  let _this = this;
  _this.loaded = Promise.create();
  _this.fontLoaded = Promise.create();
  (async function init() {
    await async function loadFont() {
      [json, texture, glyphs] = await GLTextGeometry.loadFont(font);
      if (bold) {
        [bJson, bTexture, bGlyphs] = await GLTextGeometry.loadFont(bold);
      }
      if (italic) {
        [iJson, iTexture, iGlyphs] = await GLTextGeometry.loadFont(italic);
      }
      _this.fontLoaded.resolve();
    }();
    (async function createGeometry() {
      let buffers = await GLTextThread.generate({
        font: font,
        bold: bold,
        italic: italic,
        text: text,
        width: width,
        align: align,
        size: size,
        direction: direction,
        letterSpacing: letterSpacing,
        paragraphSpacing: paragraphSpacing,
        indent: indent,
        lineHeight: lineHeight,
        wordSpacing: wordSpacing,
        wordBreak: wordBreak,
        langBreak: langBreak,
        json: json,
        glyphs: glyphs,
        bJson: bJson,
        bGlyphs: bGlyphs,
        iJson: iJson,
        iGlyphs: iGlyphs,
        config: config
      });
      _this.buffers = buffers;
      _this.texture = texture;
      _this.textureBold = bTexture;
      _this.textureItalic = iTexture;
      _this.numLines = buffers.lineLength;
      _this.height = _this.numLines * size * lineHeight;
      if (_this.onLayout) {
        _this.onLayout(buffers, texture, _this.height, _this.numLines);
      }
      _this.loaded.resolve({
        buffers: buffers,
        texture: texture,
        textureBold: bTexture,
        textureItalic: iTexture,
        height: _this.height,
        numLines: _this.numLines
      });
    })();
  })();
}, _ => {
  async function loadJSON(font) {
    return await get(function getPathTo(font, ext) {
      let fontName = GLTextGeometry.fontMapping[font] || font;
      let suffix = ext ? `.${ext}` : "";
      return Assets.getPath(`${getFontPath(font)}${fontName}${suffix}`);
    }(font, "json"));
  }
  async function loadTexture(font) {
    let base = `${getFontPath(font)}${font}`;
    let path = [`${base}.ktx2`, Assets.supportsWebP() && `${base}.webp`].filter(Boolean).find(candidate => (window.ASSETS?.SW || []).includes(candidate)) || `${base}.png`;
    let texture = await Utils3D.getTexture(path);
    texture.generateMipmaps = false;
    texture.minFilter = Texture.LINEAR;
    return texture;
  }
  function getFontPath(font) {
    if (GLTextGeometry.fontMapping[font] && GLTextGeometry.fontPath) {
      return GLTextGeometry.fontPath;
    } else {
      return "assets/fonts/";
    }
  }
  let _promises = {};
  GLTextGeometry.fontMapping = {};
  GLTextGeometry.chars = {};
  GLTextGeometry.loadFont = function (font) {
    if (!_promises[font]) {
      let promise = Promise.create();
      _promises[font] = promise;
      (async function () {
        let [json, texture] = await Promise.all([loadJSON(font), loadTexture(font)]);
        let glyphs = {};
        json.chars.forEach(deltaTime => glyphs[deltaTime.char] = deltaTime);
        promise.resolve([json, texture, glyphs]);
        GLTextGeometry.chars[font] = json.chars;
      })();
    }
    return _promises[font];
  };
});
Class(function GLTextThread() {
  function loadTextGeometry({
    font: font,
    bold: bold,
    italic: italic,
    text: text,
    width: width,
    align: align,
    size: size,
    direction: direction,
    letterSpacing: letterSpacing,
    paragraphSpacing: paragraphSpacing,
    lineHeight: lineHeight,
    wordSpacing: wordSpacing,
    wordBreak: wordBreak,
    langBreak: langBreak,
    json: json,
    glyphs: glyphs,
    bJson: bJson,
    bGlyphs: bGlyphs,
    iJson: iJson,
    iGlyphs: iGlyphs,
    indent: indent,
    config: config
  }, pid) {
    const newline = /\n/;
    const whitespace = /[^\S ]/;
    const langbreak = !!langBreak && new RegExp(langBreak);
    const dir = direction === "rtl" ? -1 : 1;
    config ||= {};
    config.boldBaseOffset = config.boldBaseOffset ? config.boldBaseOffset : 0;
    config.italicBaseOffset = config.italicBaseOffset ? config.italicBaseOffset : 0;
    let buffers;
    let scale = size / json.common.base;
    let weights = [];
    let weight = {
      0: glyphs,
      1: bGlyphs,
      2: iGlyphs
    };
    function getKernPairOffset(id1, id2) {
      for (let index = 0; index < json.kernings.length; index++) {
        let k = json.kernings[index];
        if (!(k.first < id1) && !(k.second < id2)) {
          if (k.first > id1 || k.first === id1 && k.second > id2) {
            return 0;
          } else {
            return k.amount;
          }
        }
      }
      return 0;
    }
    (function setWeights() {
      let i = 0;
      let w = 0;
      while (i < text.length) {
        let code = text.substring(i, i + 3).toLowerCase();
        let endcode = text.substring(i, i + 4).toLowerCase();
        if (code === "<b>" || code === "<i>") {
          w = code === "<b>" ? 1 : 2;
          text = text.substring(0, i) + text.substring(i + 3);
        }
        if (endcode === "</b>" || endcode === "</i>") {
          w = 0;
          text = text.substring(0, i) + text.substring(i + 4);
        }
        weights.push(w);
        i++;
      }
    })();
    (function createGeometry() {
      let numChars = text.replace(/[ \n]/g, "").length;
      buffers = {
        position: new Float32Array(numChars * 4 * 3),
        uv: new Float32Array(numChars * 4 * 2),
        local: new Float32Array(numChars * 4 * 2),
        animation: new Float32Array(numChars * 3 * 4),
        index: new Uint16Array(numChars * 6),
        weight: new Float32Array(numChars * 4)
      };
      for (let index = 0; index < numChars; index++) {
        buffers.index.set([index * 4, index * 4 + 2, index * 4 + 1, index * 4 + 1, index * 4 + 2, index * 4 + 3], index * 6);
      }
      (function layout() {
        const lines = [];
        let cursor = 0;
        let wordCursor = 0;
        let wordWidth = 0;
        let line = newLine();
        function newLine(br = false) {
          const line = {
            width: 0,
            glyphs: []
          };
          if (lines.last()) {
            lines.last().br = br;
          }
          lines.push(line);
          wordCursor = cursor;
          wordWidth = 0;
          return line;
        }
        while (cursor < text.length) {
          let prev = text[cursor - 1];
          let char = text[cursor];
          if (!line.glyphs.length && whitespace.test(char) && (!prev || !newline.test(char) || !newline.test(prev))) {
            cursor++;
            wordCursor = cursor;
            wordWidth = 0;
            continue;
          }
          if (newline.test(char)) {
            cursor++;
            line = newLine(true);
            continue;
          }
          if (!cursor && indent) {
            line.width += indent;
          }
          let style = weight[weights[cursor]] || weight[0];
          let glyph = style[char];
          if (!glyph) {
            console.warn(`font ${font} missing character '${char}'`);
            char = Object.keys(style)[0];
            glyph = style[char];
          }
          glyph.weight = weights[cursor];
          if (line.glyphs.length) {
            const prevGlyph = line.glyphs[line.glyphs.length - 1][0];
            let kern = getKernPairOffset(glyph.id, prevGlyph.id) * scale;
            line.width += kern;
            wordWidth += kern * dir;
          }
          let gl = {
            ...glyph
          };
          gl.weight = weights[cursor];
          line.glyphs.push([gl, line.width]);
          let advance = 0;
          if (whitespace.test(char)) {
            gl.whitespace = true;
            wordCursor = cursor;
            wordWidth = 0;
            advance += wordSpacing * size;
          } else {
            advance += letterSpacing * size;
          }
          advance += glyph.xadvance * scale;
          line.width += advance;
          wordWidth += advance;
          if (line.width > width) {
            if ((wordBreak || char && langBreak && !langbreak.test(char)) && line.glyphs.length > 1) {
              line.width -= advance;
              line.glyphs.pop();
              line = newLine();
              continue;
            }
            if (!wordBreak && wordWidth !== line.width) {
              let numGlyphs = cursor - wordCursor + 1;
              line.glyphs.splice(-numGlyphs, numGlyphs);
              cursor = wordCursor;
              line.width -= wordWidth;
              line = newLine();
              continue;
            }
          }
          cursor++;
        }
        if (!line.glyphs.length) {
          lines.pop();
        }
        if (align === "justify") {
          let max = -Infinity;
          lines.forEach(l => {
            l.whitespaces = 0;
            if (max < l.width) {
              max = l.width;
            }
            l.glyphs.forEach(g => {
              if (g[0].whitespace) {
                l.whitespaces++;
              }
            });
          });
          lines.forEach(l => {
            let totalToAdd = max - l.width;
            let addToWhitespace = l.whitespaces === 0 ? 0 : totalToAdd / l.whitespaces;
            l.width = max;
            let additionalOffset = 0;
            l.glyphs.forEach(g => {
              g[1] += additionalOffset;
              if (g[0].whitespace) {
                additionalOffset += addToWhitespace;
              }
            });
          });
        }
        (function populateBuffers(lines) {
          const texW = json.common.scaleW;
          const texH = json.common.scaleH;
          let geom;
          let y = (config.baseOffset ? config.baseOffset : 0.07) * size;
          let j = 0;
          let glyphIndex = 0;
          let wordIndex = -1;
          let lineId = -1;
          for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
            let line = lines[lineIndex];
            wordIndex++;
            lineId++;
            for (let index = 0; index < line.glyphs.length; index++) {
              const glyph = line.glyphs[index][0];
              let x = line.glyphs[index][1];
              if (dir === -1) {
                x = line.width - x;
              }
              if (align === "center" || align === "justify") {
                x -= line.width * 0.5;
              } else if (align === "right") {
                x -= line.width * dir;
              }
              if (whitespace.test(glyph.char)) {
                wordIndex++;
                continue;
              }
              if (glyph.weight === 1) {
                y += config.boldBaseOffset * scale;
              }
              if (glyph.weight === 2) {
                y += config.italicBaseOffset * scale;
              }
              x += glyph.xoffset * scale * dir;
              y -= glyph.yoffset * scale;
              buffers.weight.set([glyph.weight, glyph.weight, glyph.weight, glyph.weight], glyphIndex * 4);
              let w = glyph.width * scale;
              let h = glyph.height * scale;
              if (dir === -1) {
                buffers.position.set([x - w, y - h, 0, x - w, y, 0, x, y - h, 0, x, y, 0], j * 4 * 3);
              } else {
                buffers.position.set([x, y - h, 0, x, y, 0, x + w, y - h, 0, x + w, y, 0], j * 4 * 3);
              }
              buffers.animation.set([glyphIndex, wordIndex, lineId, glyphIndex, wordIndex, lineId, glyphIndex, wordIndex, lineId, glyphIndex, wordIndex, lineId], glyphIndex * 3 * 4);
              glyphIndex++;
              let u = glyph.x / texW;
              let uw = glyph.width / texW;
              let v = 1 - glyph.y / texH;
              let vh = glyph.height / texH;
              buffers.uv.set([u, v - vh, u, v, u + uw, v - vh, u + uw, v], j * 4 * 2);
              buffers.local.set([0, 1, 0, 0, 1, 1, 1, 0], j * 4 * 2);
              if (glyph.weight === 1) {
                y -= config.boldBaseOffset * scale;
              }
              if (glyph.weight === 2) {
                y -= config.italicBaseOffset * scale;
              }
              y += glyph.yoffset * scale;
              j++;
            }
            y -= size * lineHeight * (line.br ? paragraphSpacing : 1);
          }
          if (window.zUtils3D) {
            geom = new Geometry();
            geom.addAttribute("position", new GeometryAttribute(buffers.position, 3));
            geom.computeBoundingBox();
            geom.computeBoundingSphere();
          }
          let backing = [];
          for (let key in buffers) {
            backing.push(buffers[key].buffer);
          }
          buffers.lineLength = lines.length;
          if (geom) {
            buffers.boundingBox = geom.boundingBox;
            buffers.boundingSphere = geom.boundingSphere;
          }
          buffers.letterCount = glyphIndex;
          buffers.lineCount = lineId;
          buffers.wordCount = wordIndex;
          resolve(buffers, pid, backing);
        })(lines);
      })();
    })();
  }
  Thread.upload(loadTextGeometry);
  this.generate = async function (obj) {
    return Thread.shared().loadTextGeometry(obj);
  };
}, "static");
Class(function GLUI() {
  Inherit(this, Component);
  const _this = this;
  const hasMetal = !!window.Metal;
  const hasAuraAR = !!window.AURA_AR;
  function loop() {
    if (!hasMetal) {
      if (hasAuraAR && AURA_AR.active) {
        World.NUKE.postRender = null;
        AURA_AR.postRender = loop;
      }
      if (_this.Scene) {
        _this.Scene.render();
      }
      if (_this.Stage) {
        _this.Stage.render();
      }
    }
  }
  window.$gl = window.glObject = function (width, height, map, customCompile) {
    return new GLUIObject(width, height, map, customCompile);
  };
  window.$glText = window.glText = function (text, fontName, fontSize, options, customCompile) {
    return new GLUIText(text, fontName, fontSize, options, customCompile);
  };
  this.init = async function (is2D, is3D) {
    if (!_this.initialized) {
      if (is2D === undefined) {
        is2D = true;
        is3D = true;
      }
      await AssetLoader.waitForLib("zUtils3D");
      if (is2D) {
        _this.Stage = new GLUIStage();
      }
      if (is3D) {
        _this.Scene = new GLUIStage3D();
        _this.Scene.interaction.input = Mouse;
      }
      _this.wait(World, "NUKE", _ => {
        _this.initialized = true;
        if (_this.Scene) {
          World.NUKE.onBeforeRender = _this.Scene.mark;
        }
        World.NUKE.postRender = loop;
      });
    }
  };
  this.clear = function () {
    _this.Stage.clear();
    _this.Scene.clear();
  };
  this.ready = function () {
    return _this.wait(_this, "initialized");
  };
  this.renderDirect = function (render) {
    if (_this.Scene) {
      _this.Scene.renderDirect(render);
    }
    if (_this.Stage) {
      _this.Stage.renderDirect(render);
    }
  };
}, "static");
Class(function GLUIElement() {
  Inherit(this, Component);
  this.element = $gl();
  this.create = function (width, height, t) {
    return this.element.create(width, height, t);
  };
});
Class(function GLUIUtils() {
  const _this = this;
  _this.setRetinaMode = function ($obj, retinaMode, parent) {
    if (RenderManager.type === RenderManager.WEBVR) {
      retinaMode = false;
    }
    if (parent ||= $obj.anchor && $obj.anchor._parent || $obj.group._parent) {
      if (retinaMode) {
        let gluiToRTScene;
        let p = parent;
        while (p) {
          if (p.glSceneEnabled) {
            gluiToRTScene = p;
          }
          p = p.parent;
        }
        if (gluiToRTScene) {
          gluiToRTScene.glScene.add($obj);
        } else {
          GLUI.Scene.add($obj);
        }
        parent.add($obj.anchor);
        $obj.anchor.retinaAnchorFor = $obj;
        if ($obj.group.asyncPromise && !$obj.anchor.asyncPromise) {
          $obj.anchor.asyncPromise = $obj.group.asyncPromise;
        }
        if (!$obj.anchor.position.equals($obj.group.position) || !$obj.anchor.scale.equals($obj.group.scale) || !$obj.anchor.quaternion.equals($obj.group.quaternion)) {
          $obj.isDirty = true;
          if ($obj.mesh && $obj.mesh.onBeforeRender) {
            $obj.mesh.onBeforeRender();
          }
        }
      } else {
        if (_this.isRetinaMode($obj)) {
          parent.remove($obj.anchor);
          GLUI.Scene.remove($obj);
          $obj.anchor._parent = null;
          $obj.group.visible = parent.determineVisible();
          if (typeof $obj.isDirty == "boolean" && $obj.mesh && $obj.mesh.onBeforeRender) {
            $obj.isDirty = true;
            $obj.mesh.onBeforeRender();
          } else {
            $obj.group.position.setScalar(0);
            $obj.group.quaternion.set(0, 0, 0, 1);
            $obj.group.scale.setScalar(1);
          }
          $obj.deferred = false;
          $obj.parent = null;
        }
        parent.add($obj.group);
      }
    }
  };
  _this.isRetinaMode = function ($obj) {
    return RenderManager.type !== RenderManager.WEBVR && $obj.anchor && $obj.anchor._parent && $obj.parent === GLUI.Scene;
  };
}, "static");
Class(function GLUIBatch(globalUniforms = {}, _useWorldCoords, cacheSuffix = "") {
  Inherit(this, Component);
  const _this = this;
  var _timer;
  var _geometry;
  var _shader;
  var _objects = [];
  function loop() {
    if (!_geometry) {
      return;
    }
    let parent = _this.group._parent;
    while (parent) {
      if (parent.isRenderingCheck && !parent.isRenderingCheck()) {
        return;
      }
      parent = parent._parent;
    }
    let len = _objects.length;
    for (let index = 0; index < len; index++) {
      let obj = _objects[index];
      if (obj._buffers) {
        obj.mesh.onBeforeRender();
        if (_useWorldCoords) {
          obj.group.updateMatrixWorld();
          obj.mesh.getWorldPosition(obj.worldPosition);
          obj.worldRotation.setFromQuaternion(obj.mesh.getWorldQuaternion());
          obj.mesh.getWorldScale(obj.worldScale);
        }
        for (let j = obj._buffers.length - 1; j > -1; j--) {
          let buffer = obj._buffers[j];
          let dirty = false;
          dirty = !buffer.value.equals(buffer.lookup);
          buffer.value.copy(buffer.lookup);
          if (dirty) {
            let attribute = _geometry.attributes[buffer.key];
            let array = attribute.array;
            switch (buffer.key) {
              case "scale":
                if (_useWorldCoords) {
                  array[index * 2 + 0] = obj.worldScale.x;
                  array[index * 2 + 1] = obj.worldScale.y;
                } else {
                  array[index * 2 + 0] = obj.group.scale.x * obj.mesh.scale.x;
                  array[index * 2 + 1] = obj.group.scale.y * obj.mesh.scale.y;
                }
                break;
              case "rotation":
                array[index] = buffer.lookup.z;
                break;
              default:
                if (_useWorldCoords) {
                  array[index * 3 + 0] = obj.worldPosition.x;
                  array[index * 3 + 1] = obj.worldPosition.y;
                } else {
                  array[index * 3 + 0] = obj.group.position.x;
                  array[index * 3 + 1] = obj.group.position.y;
                }
                array[index * 3 + 2] = obj.mesh.renderOrder;
            }
            attribute.needsUpdate = true;
          }
        }
        for (let j = obj._uniforms.length - 1; j > -1; j--) {
          let uniform = obj._uniforms[j];
          let dirty = false;
          if (uniform.type == "f") {
            dirty = obj.mesh.shader.uniforms[uniform.key].value != uniform.value;
            uniform.value = obj.mesh.shader.uniforms[uniform.key].value;
          } else {
            dirty = !obj.mesh.shader.uniforms[uniform.key].value.equals(uniform.value);
            uniform.value.copy(obj.mesh.shader.uniforms[uniform.key].value);
          }
          if (dirty) {
            let attribute = _geometry.attributes["a_" + uniform.key];
            let array = attribute.array;
            if (uniform.type == "f") {
              array[index] = uniform.value;
            } else {
              uniform.value.toArray(array, index * uniform.components);
            }
            attribute.needsUpdate = true;
          }
        }
      }
    }
  }
  function getTypeFromSize(size) {
    switch (size) {
      case 1:
        return "float";
      case 2:
        return "vec2";
      case 3:
        return "vec3";
      case 4:
        return "vec4";
    }
  }
  function createMesh() {
    let shader = _objects[0].mesh.shader;
    _geometry = new Geometry().instanceFrom(_objects[0].mesh.geometry.clone());
    let map = {};
    let arrays = {};
    _objects.forEach((obj, i) => {
      obj.mesh.onBeforeRender();
      let buffers = [];
      let uniforms = [];
      for (let key in shader.uniforms) {
        let uniform = shader.uniforms[key];
        if (uniform) {
          if (uniform.value instanceof Color) {
            uniforms.push({
              key: key,
              type: "c",
              components: 3
            });
          }
          if (uniform.value instanceof Vector4) {
            uniforms.push({
              key: key,
              type: "v4",
              components: 4
            });
          }
          if (uniform.value instanceof Vector3) {
            uniforms.push({
              key: key,
              type: "v3",
              components: 3
            });
          }
          if (uniform.value instanceof Vector2) {
            uniforms.push({
              key: key,
              type: "v",
              components: 2
            });
          }
          if (typeof uniform.value == "number") {
            uniforms.push({
              key: key,
              type: "f",
              components: 1
            });
          }
        }
      }
      if (_useWorldCoords) {
        obj.worldScale = new Vector3();
        obj.worldRotation = new Euler();
        obj.worldPosition = new Vector3();
      }
      buffers.push({
        key: "scale",
        lookup: _useWorldCoords ? obj.worldScale : obj.group.scale,
        components: 2
      });
      buffers.push({
        key: "rotation",
        lookup: _useWorldCoords ? obj.worldRotation : obj.group.rotation,
        components: 1
      });
      buffers.push({
        key: "offset",
        lookup: _useWorldCoords ? obj.worldPosition : obj.group.position,
        components: 3
      });
      uniforms.forEach(uniform => {
        arrays["a_" + uniform.key] ||= [];
        map["a_" + uniform.key] ||= uniform;
        let value = shader.uniforms[uniform.key].value;
        if (typeof value == "object") {
          uniform.value = value.clone();
          uniform.value.toArray(arrays["a_" + uniform.key], i * uniform.components);
        } else {
          uniform.value = shader.uniforms[uniform.key].value;
          arrays["a_" + uniform.key].push(uniform.value);
        }
      });
      buffers.forEach(buffer => {
        arrays[buffer.key] ||= [];
        map[buffer.key] ||= buffer;
        buffer.value = buffer.lookup.clone();
        switch (buffer.key) {
          case "scale":
            arrays[buffer.key].push(obj.group.scale.x * obj.mesh.scale.x, obj.group.scale.y * obj.mesh.scale.y);
            break;
          case "rotation":
            arrays[buffer.key].push(buffer.lookup.z);
            break;
          default:
            arrays[buffer.key].push(buffer.lookup.x, buffer.lookup.y, obj.mesh.renderOrder);
        }
      });
      obj._buffers = buffers;
      obj._uniforms = uniforms;
      obj.shader.neverRender = true;
    });
    let attributes = [];
    let defines = [];
    for (let key in map) {
      if (key.includes("a_")) {
        attributes.push(`% ${getTypeFromSize(map[key].components)} ${key};`);
        defines.push(`${key.replace("a_", "v_")} = ${key};`);
      }
    }
    attributes = attributes.join("\n");
    defines = defines.join("\n");
    for (let key in arrays) {
      _geometry.addAttribute(key, new GeometryAttribute(new Float32Array(arrays[key]), map[key].components, 1));
    }
    let cacheKey = shader.fsName + cacheSuffix;
    if (GLUIBatch.cache[cacheKey]) {
      _shader = GLUIBatch.cache[cacheKey];
    } else {
      if (!(_shader = _this.initClass(Shader, "GLUIBatch", shader.fsName, Object.assign({}, {
        transparent: true,
        depthWrite: false,
        depthTest: false,
        customCompile: Utils.uuid()
      }, globalUniforms))).vertexShader) {
        _shader.resetProgram();
      }
      let vsSplit = _shader.vertexShader.split("__ACTIVE_THEORY_LIGHTS__");
      let fsSplit = _shader.fragmentShader.split("__ACTIVE_THEORY_LIGHTS__");
      let definitions = [];
      fsSplit[1].split("\n").forEach(line => {
        if (line.includes("uniform")) {
          if (line.includes("sampler2D")) {
            return;
          }
          let data = line.split(" ");
          definitions.push(`${data[2].replace(";", "")} = a_${data[2]}`);
          vsSplit[1] = `\nattribute ${data[1]} a_${data[2]}\nvarying ${data[1]} ${data[2]}${vsSplit[1]}`;
          vsSplit[1] = vsSplit[1].replace(line, "");
          fsSplit[1] = fsSplit[1].replace(line, `varying ${data[1]} ${data[2]}`);
        }
      });
      vsSplit[1] = vsSplit[1].replace("//vdefines", "\n" + definitions.join("\n"));
      _shader.vertexShader = vsSplit.join("__ACTIVE_THEORY_LIGHTS__");
      _shader.fragmentShader = fsSplit.join("__ACTIVE_THEORY_LIGHTS__");
      GLUIBatch.cache[cacheKey] = _shader;
    }
    shader.replicateUniformsTo(_shader);
    _this.mesh = new Mesh(_geometry, _shader);
    _this.mesh.frustumCulled = false;
    _this.group.add(_this.mesh);
  }
  this.group = new Group();
  if (typeof globalUniforms == "boolean") {
    _useWorldCoords = globalUniforms;
    globalUniforms = {};
  }
  GLUIBatch.cache ||= {};
  _this.startRender(loop);
  this.add = function (obj) {
    clearTimeout(_timer);
    _timer = _this.delayedCall(createMesh, 50);
    if (_useWorldCoords) {
      let getAlpha = obj.getAlpha;
      if (getAlpha) {
        obj.getAlpha = () => (_this.parent ? _this.parent.getAlpha() : 1) * getAlpha.call(obj);
      }
    } else {
      _this.parent?.add?.(obj);
    }
    _objects.push(obj);
  };
  this.setZ = async function (z) {
    await _this.wait("mesh");
    _this.mesh.renderOrder = z;
  };
  this.onDestroy = function () {
    if (_this.mesh) {
      _this.mesh.destroy();
    }
  };
});
Class(function GLUIBatchText(globalUniforms = {}, _useWorldCoords, _shaderName) {
  Inherit(this, Component);
  const _this = this;
  var _geometry;
  var _shader;
  var _timer;
  var _forceUpdate;
  var _promises = [];
  var _toSplice = [];
  var _objects = [];
  var _offset = 0;
  function loop() {
    if (!_geometry) {
      return;
    }
    let updated = false;
    for (let key in _geometry.attributes) {
      let attrib = _geometry.attributes[key];
      attrib.updateRange.length &&= 0;
    }
    let len = _objects.length;
    for (let index = 0; index < len; index++) {
      let obj = _objects[index];
      obj.mesh.onBeforeRender();
      if (_useWorldCoords) {
        obj.group.updateMatrixWorld();
        obj.mesh.getWorldPosition(obj.worldPosition);
        obj.worldRotation.setFromQuaternion(obj.mesh.getWorldQuaternion());
        obj.mesh.getWorldScale(obj.worldScale);
      }
      let offset = obj._offset;
      let count = obj._count;
      let end = offset + count;
      obj._buffers.forEach(buffer => {
        let dirty = false;
        dirty = !buffer.value.equals(buffer.lookup);
        buffer.value.copy(buffer.lookup);
        if (dirty) {
          let array = _geometry.attributes[buffer.key].array;
          for (let j = offset; j < end; j++) {
            switch (buffer.components) {
              case 4:
                array[j * 4 + 0] = buffer.lookup.x;
                array[j * 4 + 1] = buffer.lookup.y;
                array[j * 4 + 2] = buffer.lookup.z;
                array[j * 4 + 3] = buffer.lookup.w;
                break;
              case 3:
                array[j * 3 + 0] = buffer.lookup.x;
                array[j * 3 + 1] = buffer.lookup.y;
                array[j * 3 + 2] = buffer.lookup.z;
                break;
              case 2:
                array[j * 2 + 0] = buffer.lookup.x;
                array[j * 2 + 1] = buffer.lookup.y;
                break;
              case 1:
                array[j] = buffer.lookup.z;
            }
          }
          updated = true;
          buffer.updateRange.offset = offset * buffer.components;
          buffer.updateRange.count = count * buffer.components;
          _geometry.attributes[buffer.key].updateRange.push(buffer.updateRange);
          _geometry.attributes[buffer.key].needsUpdate = true;
        }
      });
      obj._uniforms.forEach(uniform => {
        let dirty = false;
        if (uniform.type == "f") {
          dirty = obj.mesh.shader.uniforms[uniform.key].value != uniform.value;
          uniform.value = obj.mesh.shader.uniforms[uniform.key].value;
        } else {
          dirty = !obj.mesh.shader.uniforms[uniform.key].value.equals(uniform.value);
          uniform.value.copy(obj.mesh.shader.uniforms[uniform.key].value);
        }
        if (dirty || _forceUpdate) {
          let array = _geometry.attributes["a_" + uniform.key].array;
          for (let j = offset; j < end; j++) {
            if (uniform.type == "f") {
              array[j] = obj.mesh.shader.uniforms[uniform.key].value;
            } else {
              obj.mesh.shader.uniforms[uniform.key].value.toArray(array, j * uniform.components);
            }
          }
          updated = true;
          uniform.updateRange.offset = offset * uniform.components;
          uniform.updateRange.count = count * uniform.components;
          _geometry.attributes["a_" + uniform.key].updateRange.push(uniform.updateRange);
          _geometry.attributes["a_" + uniform.key].needsUpdate = true;
        }
      });
    }
    if (updated) {
      for (let key in _geometry.attributes) {
        let bottom;
        let attrib = _geometry.attributes[key];
        if (!attrib.updateRange.length) {
          continue;
        }
        let toSplice = _toSplice;
        toSplice.length = 0;
        for (let index = 0; index < attrib.updateRange.length; index++) {
          let current = attrib.updateRange[index];
          let prev = attrib.updateRange[index - 1];
          if (prev) {
            if (prev.offset + prev.count == current.offset) {
              bottom.count += current.count;
              toSplice.push(index);
            } else {
              bottom = current;
            }
          } else {
            bottom = current;
          }
        }
        for (let index = toSplice.length - 1; index > -1; index--) {
          attrib.updateRange.splice(toSplice[index], 1);
        }
      }
    }
    _forceUpdate = false;
  }
  async function createMesh() {
    if (_this.flag("mesh")) {
      return;
    }
    _this.flag("mesh", true);
    await Promise.all(_promises);
    await _this.wait(100);
    let mesh = new Mesh(_geometry, _shader);
    _this.mesh = mesh;
    mesh.frustumCulled = false;
    _this.group.add(mesh);
  }
  this.group = new Group();
  this.enable3D = () => {};
  if (typeof globalUniforms == "boolean") {
    _useWorldCoords = globalUniforms;
    globalUniforms = {};
  }
  _this.flag("canLoad", true);
  _this.startRender(loop);
  _this.add = async function (obj) {
    await _this.flag("canLoad");
    if (_this.destroy) {
      _this.flag("canLoad", false);
      await obj.loaded();
      obj.mesh.shader.neverRender = true;
      _promises.push(obj.loaded());
      (function addAttributes(obj, mesh) {
        let {
          geometry: geometry,
          shader: shader
        } = mesh;
        let count = geometry.attributes.uv.count;
        mesh.onBeforeRender();
        let buffers = [];
        let uniforms = [];
        for (let key in shader.uniforms) {
          let uniform = shader.uniforms[key];
          if (uniform.value instanceof Color) {
            uniforms.push({
              key: key,
              type: "c",
              components: 3
            });
          }
          if (uniform.value instanceof Vector3) {
            uniforms.push({
              key: key,
              type: "v3",
              components: 3
            });
          }
          if (uniform.value instanceof Vector4) {
            uniforms.push({
              key: key,
              type: "v4",
              components: 4
            });
          }
          if (uniform.value instanceof Vector2) {
            uniforms.push({
              key: key,
              type: "v",
              components: 2
            });
          }
          if (typeof uniform.value == "number") {
            uniforms.push({
              key: key,
              type: "f",
              components: 1
            });
          }
        }
        if (_useWorldCoords) {
          obj.worldScale = new Vector3();
          obj.worldRotation = new Euler();
          obj.worldPosition = new Vector3();
        }
        buffers.push({
          key: "offset",
          lookup: _useWorldCoords ? obj.worldPosition : obj.group.position,
          components: 3
        });
        buffers.push({
          key: "scale",
          lookup: _useWorldCoords ? obj.worldScale : obj.group.scale,
          components: 2
        });
        buffers.push({
          key: "rotation",
          lookup: _useWorldCoords ? obj.worldRotation : obj.group.rotation,
          components: 1
        });
        uniforms.forEach(uniform => {
          uniform.updateRange = {};
          uniform.value = shader.uniforms[uniform.key].value;
          if (typeof uniform.value == "object") {
            uniform.value = uniform.value.clone();
          }
          uniform.buffer = new Float32Array(count * uniform.components);
        });
        buffers.forEach(buffer => {
          buffer.updateRange = {};
          buffer.value = buffer.lookup.clone();
          buffer.buffer = new Float32Array(count * buffer.components);
        });
        for (let index = 0; index < count; index++) {
          buffers.forEach(buffer => {
            switch (buffer.components) {
              case 4:
                buffer.buffer[index * 4 + 0] = buffer.lookup.x;
                buffer.buffer[index * 4 + 1] = buffer.lookup.y;
                buffer.buffer[index * 4 + 2] = buffer.lookup.z;
                buffer.buffer[index * 4 + 3] = buffer.lookup.w;
                break;
              case 3:
                buffer.buffer[index * 3 + 0] = buffer.lookup.x;
                buffer.buffer[index * 3 + 1] = buffer.lookup.y;
                buffer.buffer[index * 3 + 2] = buffer.lookup.z;
                break;
              case 2:
                buffer.buffer[index * 2 + 0] = buffer.lookup.x;
                buffer.buffer[index * 2 + 1] = buffer.lookup.y;
                break;
              case 1:
                buffer.buffer[index] = buffer.lookup.z;
            }
          });
          uniforms.forEach(uniform => {
            if (uniform.type == "f") {
              uniform.buffer[index] = shader.uniforms[uniform.key].value;
            } else {
              shader.uniforms[uniform.key].value.toArray(uniform.buffer, index * uniform.components);
            }
          });
        }
        buffers.forEach(buffer => {
          geometry.addAttribute(buffer.key, new GeometryAttribute(buffer.buffer, buffer.components));
        });
        uniforms.forEach(uniform => {
          geometry.addAttribute("a_" + uniform.key, new GeometryAttribute(uniform.buffer, uniform.components));
        });
        obj._offset = _offset;
        obj._count = count;
        obj._uniforms = uniforms;
        obj._buffers = buffers;
        _objects.push(obj);
        _offset += count;
      })(obj, obj.mesh);
      if (_useWorldCoords) {
        let getAlpha = obj.getAlpha;
        if (getAlpha) {
          obj.getAlpha = () => (_this.parent ? _this.parent.getAlpha() : 1) * getAlpha.call(obj);
        }
      } else {
        _this.parent.add(obj);
      }
      if (_geometry) {
        _geometry.merge(obj.mesh.geometry);
      } else {
        (function initGeometry(mesh) {
          if (!(_shader = _this.initClass(Shader, _shaderName || "GLUIBatchText", _shaderName || mesh.shader.fsName, Object.assign({}, {
            transparent: true,
            depthWrite: false,
            customCompile: `${mesh.shader.vsName}|${mesh.shader.fsName}|instance`
          }, globalUniforms))).vertexShader) {
            _shader.resetProgram();
          }
          let vsSplit = _shader.vertexShader.split("__ACTIVE_THEORY_LIGHTS__");
          let fsSplit = _shader.fragmentShader.split("__ACTIVE_THEORY_LIGHTS__");
          let definitions = [];
          let definitionSplit = [];
          fsSplit[1].split("\n").forEach(line => {
            if (line.includes("uniform")) {
              if (line.includes("sampler2D")) {
                return;
              }
              let data = line.split(" ");
              definitions.push(`${data[2].replace(";", "")} = a_${data[2]}`);
              vsSplit[1] = `\nattribute ${data[1]} a_${data[2]}\nvarying ${data[1]} ${data[2]}${vsSplit[1]}`;
              vsSplit[1] = vsSplit[1].replace(line, "");
              fsSplit[1] = fsSplit[1].replace(line, `varying ${data[1]} ${data[2]}`);
            }
          });
          definitions.forEach(def => definitionSplit.push(def.split(" =")[0].trim()));
          let baseVS = Shaders.getShader(mesh.shader.vsName + ".vs");
          if (baseVS.includes("//start batch main")) {
            let main = baseVS.split("//start batch main")[1].split("//end batch main")[0];
            vsSplit[1] = vsSplit[1].replace("//custommain", main);
            let beforeMain = baseVS.split("void main() {")[0];
            beforeMain = beforeMain.replace("uniform sampler2D tMap;", "");
            beforeMain = beforeMain.replace("varying vec2 vUv;", "");
            beforeMain.split("\n").forEach(line => {
              definitionSplit.forEach(def => {
                if (line.includes(def) && line.includes(["uniform", "varying"])) {
                  beforeMain = beforeMain.replace(line, "");
                }
              });
            });
            vsSplit[0] += beforeMain;
          }
          vsSplit[1] = vsSplit[1].replace("//vdefines", "\n" + definitions.join("\n"));
          _shader.vertexShader = vsSplit.join("__ACTIVE_THEORY_LIGHTS__");
          _shader.fragmentShader = fsSplit.join("__ACTIVE_THEORY_LIGHTS__");
          mesh.shader.copyUniformsTo(_shader);
          _geometry = mesh.geometry.clone();
          for (let key in _geometry.attributes) {
            _geometry.attributes[key].updateRange = [];
          }
        })(obj.mesh);
      }
      _this.flag("canLoad", true);
      clearTimeout(_timer);
      _timer = _this.delayedCall(createMesh, 50);
      obj.isDirty = true;
    }
  };
  _this.forceUpdate = function () {
    _forceUpdate = true;
  };
  _this.onDestroy = function () {
    if (_this.mesh) {
      _this.mesh.destroy();
    }
  };
});
Class(function GLUIStageInteraction2D(_camera, _scene, _stage, _custom) {
  Inherit(this, Component);
  const _this = this;
  var _ray;
  var _over;
  var _click;
  var _customTest;
  var _disabled;
  var _blocked;
  var _test = [];
  var _objects = this.objects = [];
  var _hold = new Vector2();
  new Vector2();
  var _lastTestedPoint = new Vector2();
  var _plane = new Plane();
  function cacheTopScene(obj) {
    let p = obj;
    while (p) {
      if (p instanceof Scene) {
        obj.interactionScene = p;
      }
      p = p._parent;
    }
  }
  function testObjects() {
    let objects = GLUI.Stage.interaction.objects;
    _test.length = 0;
    for (let index = objects.length - 1; index > -1; index--) {
      let obj = objects[index];
      if (!obj.interactionScene) {
        cacheTopScene(obj);
      }
      if (obj.forceGLUIInteraction || obj.determineVisible() && _scene == obj.interactionScene) {
        _test.push(obj);
      }
    }
    return _test;
  }
  function externalStart() {
    if (!_this._invisible) {
      start(_lastTestedPoint);
    }
  }
  function externalRelease() {
    if (!_this._invisible) {
      end(_lastTestedPoint);
    }
  }
  function move(event) {
    if (GLUI.PREVENT_INTERACTION || _this._invisible || _disabled || _blocked) {
      return;
    }
    if (!_ray) {
      (_ray = new Raycaster(_camera)).testVisibility = false;
    }
    let objects = testObjects();
    if (!objects.length) {
      if (_over) {
        _over._onOver({
          action: "out",
          object: _over
        });
        _over = null;
        Stage.cursor("auto");
      }
      return;
    }
    let hit = _ray.checkHit(objects, event, _stage);
    try {
      if (hit[0]) {
        if (!_customTest) {
          GLUI.HIT = true;
        }
        let obj = hit[0].object.glui;
        if (!_over) {
          (_over = obj)._onOver({
            action: "over",
            object: obj
          });
          Stage.cursor("pointer");
        }
        if (_over != obj) {
          _over._onOver({
            action: "out",
            object: _over
          });
          (_over = obj)._onOver({
            action: "over",
            object: obj
          });
          Stage.cursor("pointer");
        }
      } else {
        if (!_customTest) {
          GLUI.HIT = false;
        }
        if (_over) {
          _over._onOver({
            action: "out",
            object: _over
          });
          _over = null;
          Stage.cursor("auto");
        }
      }
    } catch (error) {
      console.warn(error);
    }
  }
  function start(event) {
    let handlingEvent = !(event instanceof Vector2);
    let checkDefault = GLUI.PREVENT_DEFAULT_INTERACTION && handlingEvent;
    let checkPrevention = GLUI.PREVENT_INTERACTION || _this._invisible || _disabled || _blocked;
    if (!checkDefault && !checkPrevention) {
      if ((!_custom || !handlingEvent) && (!!Device.mobile || RenderManager.type == RenderManager.WEBVR)) {
        move(event);
      }
      if (_over && !_click) {
        _click = _over;
        _hold.copy(event);
        _hold.time = Date.now();
      }
    }
  }
  function end(event) {
    if (!GLUI.PREVENT_INTERACTION && !_this._invisible && !_disabled && !_blocked) {
      if (_customTest && Device.mobile && _click && _over == null) {
        _over = _click;
      }
      GLUI.HIT = false;
      if (_click) {
        if (Date.now() - _hold.time > 750) {
          return _click = null;
        }
        if (_click == _over) {
          try {
            _blocked = true;
            _this.delayedCall(_ => {
              _blocked = false;
            }, _this.preventDoubleClickTime);
            _click._onClick({
              action: "click",
              object: _click
            });
            if ((Device.mobile || _custom) && _over) {
              _over._onOver({
                action: "out",
                object: _over
              });
              _over = null;
              Stage.cursor("auto");
            }
          } catch (error) {
            console.warn(error);
          }
        }
      }
      _click = null;
    }
  }
  function findCapture(object) {
    let capture = object.__slc;
    if (capture === undefined && window.UI3D) {
      return object.__slc = UI3D.findStageLayoutCapture(object) || null;
    } else {
      return capture;
    }
  }
  this.preventDoubleClickTime = 300;
  (function addListeners() {
    if (!_custom) {
      _this.events.sub(Mouse.input, Interaction.MOVE, move);
    }
    _this.events.sub(Mouse.input, Interaction.START, start);
    _this.events.sub(Mouse.input, Interaction.END, end);
    _this.events.sub(Interaction3D.EXTERNAL_PRESS, externalStart);
    _this.events.sub(Interaction3D.EXTERNAL_RELEASE, externalRelease);
  })();
  _this.startRender(_ => {});
  this.add = function (obj) {
    if (obj) {
      _objects.push(obj.mesh || obj);
    }
  };
  this.remove = function (obj) {
    if (obj) {
      _objects.remove(obj.mesh || obj);
    }
  };
  this.testWith = function (point, id) {
    point.customTest = true;
    _lastTestedPoint.copy(point);
    _lastTestedPoint.customTest = true;
    _customTest = true;
    move(point);
    if (Device.mobile && RenderManager.type != RenderManager.WEBVR && _over) {
      start(point);
    }
  };
  this.testWithFinger = function (point, distance, minDistance) {
    if (!_ray) {
      (_ray = new Raycaster(_camera)).testVisibility = false;
    }
    _customTest = true;
    let objects = testObjects();
    if (objects.length) {
      if (distance < 0.02) {
        let hit = _ray.checkHit(objects, point, _stage);
        try {
          if (hit[0]) {
            let obj = hit[0].object.glui;
            if (!obj._preventClickTime || Render.TIME - obj._preventClickTime > _this.preventDoubleClickTime) {
              if (!obj._requiresClear) {
                _over = obj;
                obj._onOver({
                  action: "over",
                  object: obj
                });
                obj._onClick({
                  action: "click",
                  object: obj
                });
                obj._preventClickTime = Render.TIME;
                obj._requiresClear = true;
              }
            }
          } else if (_over) {
            _over._requiresClear = false;
            _over._onOver({
              action: "out",
              object: _over
            });
            _over = null;
          }
        } catch (error) {
          console.warn(error);
        }
      } else if (_over) {
        _over._requiresClear = false;
        _over._onOver({
          action: "out",
          object: _over
        });
        _over = null;
      }
    }
  };
  this.checkObjectHit = function (object, mouse) {
    let capture = findCapture(object);
    if (capture) {
      return capture.checkObjectHit(object.mesh || object, mouse);
    } else {
      if (!_ray) {
        (_ray = new Raycaster(_camera)).testVisibility = false;
      }
      return _ray.checkHit(object.mesh || object, mouse, _stage)[0];
    }
  };
  this.checkObjectFromValues = function (object, origin, direction) {
    let capture = findCapture(object);
    if (capture) {
      return capture.checkObjectFromValues(object.mesh || object, origin, direction);
    } else {
      if (!_ray) {
        (_ray = new Raycaster(_camera)).testVisibility = false;
      }
      return _ray.checkFromValues(object.mesh || object, origin, direction)[0];
    }
  };
  this.getObjectHitLocalCoords = function (v, object, mouse) {
    let capture = findCapture(object);
    if (capture) {
      return capture.getObjectHitLocalCoords(v, object, mouse);
    }
    let hit = _this.checkObjectHit(object, mouse);
    if (hit) {
      v.copy(hit.point);
      return hit.object.worldToLocal(v);
    }
    {
      let mesh = object.mesh || object;
      _plane.normal.set(0, 0, 1).applyQuaternion(mesh.getWorldQuaternion());
      _plane.constant = -mesh.getWorldPosition().dot(_plane.normal);
      _ray.ray.intersectPlane(_plane, v);
      return mesh.worldToLocal(v);
    }
  };
  this.set("_disabled", v => {
    if (_disabled = v) {
      _click = null;
      if (_over) {
        _over._onOver({
          action: "out",
          object: _over
        });
        _over = null;
        Stage.cursor("auto");
      }
    }
  });
  this.onInvisible = () => {
    _click = null;
    if (_over) {
      _over._onOver({
        action: "out",
        object: _over
      });
      _over = null;
      Stage.cursor("auto");
    }
  };
});
Class(function GLUIStageInteraction3D() {
  Inherit(this, Component);
  function onHover(event) {
    event.mesh.glui._onOver({
      action: event.action,
      object: event.mesh.glui
    });
  }
  function onClick(event) {
    event.mesh.glui._onClick({
      action: event.action,
      object: event.mesh.glui
    });
  }
  this.add = function (obj, camera = World.CAMERA) {
    Interaction3D.find(camera).add(obj.mesh || obj, onHover, onClick);
  };
  this.remove = function (obj, camera = World.CAMERA) {
    Interaction3D.find(camera).remove(obj.mesh || obj);
  };
  this.checkObjectHit = function (object, mouse, camera = World.CAMERA) {
    return Interaction3D.find(camera).checkObjectHit(object.mesh, mouse);
  };
  this.checkObjectFromValues = function (object, origin, direction, camera = World.CAMERA) {
    return Interaction3D.find(camera).checkObjectFromValues(object.mesh, origin, direction);
  };
  this.getObjectHitLocalCoords = function (v, object, mouse, camera = World.CAMERA) {
    return Interaction3D.find(camera).getObjectHitLocalCoords(v, object.mesh, mouse);
  };
});
Class(function GLUICornerPin($obj) {
  Inherit(this, Component);
  const _this = this;
  var _geom;
  var _vertices;
  var _last;
  function loop() {
    _vertices[0] = _this.tl.x;
    _vertices[1] = -_this.tl.y;
    _vertices[3] = _vertices[9] = _this.bl.x;
    _vertices[4] = _vertices[10] = -_this.bl.y;
    _vertices[6] = _vertices[15] = _this.tr.x;
    _vertices[7] = _vertices[16] = -_this.tr.y;
    _vertices[12] = _this.br.x;
    _vertices[13] = -_this.br.y;
    if (function dirty() {
      let a = _vertices;
      let b = _last;
      for (let index = a.length - 1; index > -1; index--) {
        if (a[index] != b[index]) {
          return true;
        }
      }
      return false;
    }()) {
      _geom.attributes.position.needsUpdate = true;
    }
    _last.set(_vertices);
  }
  this.tl = new Vector2(0, 0);
  this.tr = new Vector2($obj.width, 0);
  this.bl = new Vector2(0, $obj.height);
  this.br = new Vector2($obj.width, $obj.height);
  (function initGeometry() {
    _geom = $obj.mesh.geometry.toNonIndexed();
    $obj.useGeometry(_geom);
    $obj.mesh.scale.set(1, 1, 1);
    _vertices = _geom.attributes.position.array;
    _last = new Float32Array(_vertices);
  })();
  _this.startRender(loop);
  this.update = function () {
    this.tl.set(0, 0);
    this.tr.set($obj.width, 0);
    this.bl.set(0, $obj.height);
    this.br.set($obj.width, $obj.height);
  };
  this.tween = function (type, val, time, ease, delay) {
    val = val instanceof Vector2 ? val : new Vector2(val.x, val.y);
    return tween(_this[type], val, time, ease, delay);
  };
});


export default {};
