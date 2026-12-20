"""Isolate the shipped Contact layer. Run from the repository root with Python Playwright and Chromium."""
from pathlib import Path
import os, re, sys, subprocess
from playwright.sync_api import sync_playwright

base="http://127.0.0.1:3100"
mark=sys.argv[1] if len(sys.argv)>1 else 'current'
def read(name):
 if mark=='current':
  return Path(name).read_bytes() if Path(name).is_file() else None
 return subprocess.run(['git','show',mark+':'+name],capture_output=True,check=True).stdout
src=read('index.html').decode()
html='''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#050d12;color:white}body:after{content:'';height:250vh;display:block}</style>'''+''.join(re.findall('<link [^>]+stylesheet[^>]+>',src))+'''<body class="stilledev-contact-open"><script>
let lab={lcp:null,cls:0,interaction:null,frames:[],draw:[]};window.lab=lab;
for (let type of ["largest-contentful-paint","layout-shift","event"]) new PerformanceObserver(l=>{for(let e of l.getEntries()){
if(type==="layout-shift"&&!e.hadRecentInput)lab.cls+=e.value;
if(type==="largest-contentful-paint") lab.lcp=e.startTime;
if(type==="event"&&e.interactionId)lab.interaction=Math.max(lab.interaction||0,e.duration);
}}).observe({type,buffered:true,durationThreshold:16});
let raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=cb=>raf(t=>{let s=performance.now();cb(t);lab.draw.push(performance.now()-s)});
function count(t){lab.frames.push(t);raf(count)}raf(count);
</script>'''+src[src.index('<div class="studio-horizon"'):src.index('</nav>',src.index('id="stilledev-contact-directory"'))+6].replace('id="stilledev-contact-directory" hidden','id="stilledev-contact-directory"')+''.join(re.findall('<script [^>]*stilledev-(?:atlas|core|bug|call)[^>]+></script>',src))
def serve(r):
 url=r.request.url
 if url==base+'/':return r.fulfill(body=html,content_type='text/html')
 f=Path(url[len(base)+1:].split('?')[0])
 if url.startswith(base+'/assets/') and '..' not in f.parts and (f.is_file() or str(f)=='assets/js/stilledev-atlas.js'):
  import mimetypes
  if str(f).startswith('assets/'):
   return r.fulfill(body=read(str(f)),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
 r.abort()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROME_PATH","/usr/bin/chromium"),args=['--disable-background-networking','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 for w,h in [(1280,820),(390,844)]:
  p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1 if w>400 else 2,is_mobile=w<400,has_touch=w<400)
  p.route('**/*',serve)
  p.on('pageerror',lambda e: print('ERR',e))
  p.goto(base+'/')
  p.wait_for_timeout(800)
  p.evaluate('''() =>{let t=performance.now();function step(s){window.scrollTo(0,(s-t)*.18);if(s-t<3300)requestAnimationFrame(step)}requestAnimationFrame(step)}''')
  p.wait_for_timeout(3500)
  lab=p.evaluate("lab")
  if os.environ.get('CAPTURE_DIR'):
   p.screenshot(path=str(Path(os.environ['CAPTURE_DIR'])/(mark+str(w)+'.png')))
  try:
   p.locator('[data-plan-call]').click(timeout=1500)
   p.wait_for_timeout(280)
   assert p.locator('#call-clock').is_visible()
   p.keyboard.press('Escape')
   p.wait_for_timeout(250)
  except Exception as e: print('ERR',str(e)[:90])
  f=lab['frames'];dt=sorted(y-x for x,y in zip(f,f[1:]));cpu=lab['draw']
  print(mark,w,round(1000*len(dt)/(f[-1]-f[0]),2),round(dt[int(.95*len(dt))],1),'callbacks ms',round(sum(cpu)), 'lcp',lab['lcp'],'cls',lab['cls'],'interaction',p.evaluate('lab.interaction'),flush=True)
  p.close()
 b.close()
