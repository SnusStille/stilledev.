// ActiveTheory Shader: LightVolume.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES
attribute vec3 offset;
attribute vec4 attribs;

#!UNIFORMS
uniform sampler2D tMap;
uniform sampler2D tMask;

uniform float uScale;
uniform float uSeparation;
uniform float uAlpha;
uniform float uMaskScale;
uniform float uRotateSpeed;
uniform float uRotateTexture;
uniform float uNoiseScale;
uniform float uNoiseSpeed;
uniform float uNoiseRange;
uniform float uOffset;
uniform float uScrollX;
uniform float uScrollY;
uniform float uHueShift;
uniform vec3 uColor;

#!VARYINGS
varying vec2 vUv;
varying vec3 vPos;
varying vec4 vAttribs;
varying float vOffset;

#!SHADER: LightVolume.vs

#require(instance.vs)
#require(rotation.glsl)

void main() {
    vec3 pos = transformPosition(position, offset * uSeparation, uScale);
    pos = vec3(vec4(pos, 1.0) * rotationMatrix(vec3(0.0, 0.0, 1.0), radians(360.0 * 0.1 * offset.z * uOffset)));

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

    vUv = uv;
    vPos = pos;
    vAttribs = attribs;
    vOffset = offset.z * 10.0;
}

#!SHADER: LightVolume.fs

#require(rgb2hsv.fs)
#require(range.glsl)
#require(transformUV.glsl)
#require(simplenoise.glsl)

void main() {
    vec3 color = rgb2hsv(uColor);
    color += vOffset * uHueShift * 0.01;
    color = hsv2rgb(color);

    vec2 auv = vUv;
    if (uRotateTexture > 0.0) {
        auv = rotateUV(vUv, time * uRotateTexture * 0.1);
    }

    float alpha = texture2D(tMap, auv).r;

    vec2 uv = scaleUV(vUv, vec2(uMaskScale));

    if (uNoiseSpeed > 0.0) {
        float noise = cnoise(vPos * uNoiseScale + (time * uNoiseSpeed));
        uv += noise * uNoiseRange * 0.1;
        uv = scaleUV(uv, vec2(range(noise, -1.0, 0.0, 0.96, 1.02)));
        uv.x += sin(time * 0.04) * 0.3;
    }

    if (uRotateSpeed > 0.0) {
        uv = rotateUV(uv, uRotateSpeed * time * range(vAttribs.x, 0.0, 1.0, 0.5, 1.5));
        uv.x += time * uScrollX * 0.1 * range(vAttribs.y, 0.0, 1.0, 0.5, 1.5);
        uv.y += time * uScrollY * 0.1 * range(vAttribs.z, 0.0, 1.0, 0.5, 1.5);
    }

    float mask = texture2D(tMask, uv).r;
    alpha *= mask;

    #drawbuffer Color gl_FragColor = vec4(color, alpha * uAlpha);
    #drawbuffer VolumetricLight gl_FragColor = vec4(color, alpha * uAlpha);
}
