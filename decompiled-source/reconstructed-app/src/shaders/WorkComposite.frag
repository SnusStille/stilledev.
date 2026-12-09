// ActiveTheory Shader: WorkComposite.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

uniform sampler2D tDiffuse;
uniform sampler2D tDetail;
uniform float uRGBStrength;
uniform float uTransition;
uniform vec2 uContrast;

varying vec2 vUv;

#require(UnrealBloom.fs)
#require(rgbshift.fs)
#require(contrast.glsl)
#require(simplenoise.glsl)
#require(transformUV.glsl)

float random (in vec2 st) {
    return fract(sin(dot(st.xy,
                         vec2(12.9898,78.233)))*
        43758.5453123);
}

float noise (in vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);

    // Four corners in 2D of a tile
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));

    vec2 u = f * f * (3.0 - 2.0 * f);

    return mix(a, b, u.x) +
            (c - a)* u.y * (1.0 - u.x) +
            (d - b) * u.x * u.y;
}

#define OCTAVES 6
float fbm (in vec2 st) {
    // Initial values
    float value = 0.0;
    float amplitude = .5;
    float frequency = 0.;
    //
    // Loop of octaves
    for (int i = 0; i < OCTAVES; i++) {
        value += amplitude * noise(st);
        st *= 2.;
        amplitude *= .5;
    }
    return value;
}

void main() {
    
    if (uTransition > 0.001 && uTransition < 0.999) {
        vec2 uv = gl_FragCoord.xy / resolution;
        vec2 squareuv = (uv - vec2(0.5)) * (resolution.x > resolution.y
            ? vec2(resolution.x / resolution.y, 1.)
            : vec2(1., resolution.y / resolution.x)) + vec2(0.5);

        float trans = uTransition * 1.5; //trans = 0.3;
        vec2 dir = normalize(uv - vec2(0.5));
        float noise = fbm(dir);
        squareuv += smoothstep(0.2, 0.4, trans) * noise * dir * 0.2;
        float d = smoothstep(trans + 0.25, trans - 0.25, distance(squareuv, vec2(0.5)));

        d *= smoothstep(0.0, 0.5, uTransition);

        vec2 fromuv = (uv - vec2(0.5)) / (1. + d) + vec2(0.5);
        //fromuv = scaleUV(fromuv, vec2(1.0 + uTransition * 0.5));
        vec2 touv = (uv - vec2(0.5)) / (2. - d) + vec2(0.5);

        fromuv = scaleUV(fromuv, vec2(1.0 + uTransition * 0.1));

        vec3 from = getRGB(tDiffuse, fromuv, 0.2, 0.005 * uTransition).rgb;
        vec3 to = getRGB(tDetail, touv, 0.2, 0.001 * (1.0 - uTransition)).rgb;


        from *= smoothstep(1.0, 0.5, uTransition);
        to *= smoothstep(0.2, 0.6, uTransition);

        vec3 color;

        // color = vec3(d);
        // color = vec3(noise);

        from *= mix(1.0, 2.0, d);
        to *= mix(2.0, 1.0, d);

        color = mix(from, to, d);
        gl_FragColor = vec4(color, 1.0);
    } else {
        if (uTransition > 0.999) {
            gl_FragColor = texture2D(tDetail, vUv);    
        } else {
            gl_FragColor = texture2D(tDiffuse, vUv);
        }
    }


    // vec3 color = texture2D(tDiffuse, vUv).rgb;//getRGB(tDiffuse, vUv, 0.3, 0.000 * uRGBStrength).rgb;
    // color = adjustContrast(color, uContrast.x, uContrast.y);
    // color += pow(getUnrealBloom(vUv), vec3(2.0));
    // color += (-0.5 + getNoise(vUv, time)) * 0.05;
}
