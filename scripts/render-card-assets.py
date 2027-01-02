"""Generate studio art offline from the shipped WebGL sky. Run from the repo root.
Requires Playwright Chromium, segno, Pillow and zxing-cpp. No external rendering service.
"""
from pathlib import Path
from base64 import b64decode
from shutil import which
import segno
import zxingcpp
from PIL import Image
from playwright.sync_api import sync_playwright

skies = ["fjord", "eclipse", "glacier"]
projects = ["budai", "custom-websites", "quick-fixes", "launch-check", "stillemaklarna"]
public = Path("assets/meta/skies")
labs = Path("oliver-portfolio/public/studio/cards")
for directory, names, base in [(public, skies, "?sky="), (labs, projects, "oliver-stille/project/")]:
    directory.mkdir(exist_ok=True)
    for name in names:
        url = "https://www.stilledev.se/" + base + name
        code = segno.make_qr(url, error="M")
        path = directory / (name + ".png")
        code.save(path, scale=10, border=4)
        assert zxingcpp.read_barcode(Image.open(path).convert("L")).text == url

shaders = Path("assets/shaders/compiled.vs").read_text()
def shader(name):
    return shaders.split("{@}" + name + ".glsl{@}")[1].split("{@}")[0]

# Evaluate against black and white to recover the amount of background that
# shines through each pixel. This keeps the glow transparent in PNG exports.
source = """#version 300 es
precision highp float;
uniform vec3 uEdition;
const vec2 resolution = vec2(3240.,1620.);
out vec4 outColor;
""" + shader("studioSky").replace("#require(studioEdition.glsl)", shader("studioEdition")) + """
void main(){
    vec2 uv=gl_FragCoord.xy/1200.-.5;
    float size=uEdition.x+uEdition.y>.5 ? .52 : .56;
    vec2 p=uv*size+vec2(-.57,.153+(uEdition.x+uEdition.y>.5 ? 0. : .022));
    vec3 rgb=skyBody(vec3(0.),p,3.,0.,uEdition);
    vec3 white=skyBody(vec3(1.),p,3.,0.,uEdition);
    float alpha=max(1.-(white.r-rgb.r),max(rgb.r,max(rgb.g,rgb.b)));
    alpha=clamp(alpha,.0,1.);
    float fade=1.-smoothstep(.306,.499,length(uv));
    outColor=vec4(rgb/max(.001,alpha),alpha*fade);
}
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    images = page.evaluate("""source => {
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=1200;
        const gl=canvas.getContext('webgl2',{premultipliedAlpha:false});
        const program=gl.createProgram();
        function attach(type,code){
            const s=gl.createShader(type);
            gl.shaderSource(s,code);
            gl.compileShader(s);
            if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
            gl.attachShader(program,s);
        }
        attach(gl.VERTEX_SHADER,`#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`);
        attach(gl.FRAGMENT_SHADER,source);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        return [0,1,2].map(i=>{
            gl.uniform3f(gl.getUniformLocation(program,'uEdition'),+(i===1),+(i===2),0);
            gl.drawArrays(gl.TRIANGLES,0,3);
            return canvas.toDataURL('image/webp',.94).split(',')[1];
        });
    }""", source)
    for name, image in zip(skies, images):
        (public / (name + ".webp")).write_bytes(b64decode(image))
    browser.close()
