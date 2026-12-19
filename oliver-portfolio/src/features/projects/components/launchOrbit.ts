// Orthographic kinetic instrument. One turn is the exact length of the Work loop.
export function orbitFrame(ctx:CanvasRenderingContext2D, phase:number, progress:number, pitch=0) {
  const {width:w,height:h}=ctx.canvas, tau=Math.PI*2;
  const r=Math.min(w,h)*.45;
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.translate(w/2,h/2);
  ctx.scale(r/250,r/250);
  const glow=ctx.createRadialGradient(0,0,45,0,0,245);
  glow.addColorStop(0,'#1b4746'); glow.addColorStop(.6,'#0e262b'); glow.addColorStop(1,'#0e262b00');
  ctx.fillStyle=glow;ctx.fillRect(-250,-250,500,500);
  // Ticks on the index ring mark the completed checks.
  for(let i=0;i<180;i++){
    ctx.fillStyle=i/180<progress?'#b5ffdf':i%15?'#446064':'#c3d6cf';
    ctx.fillRect(-.65,-245,1.3,i%15?4:11);ctx.rotate(tau/180);
  }
  ctx.globalCompositeOperation='lighter';
  for(let band=0;band<6;band++){
    const tilt=.54+band*.17+.31*Math.cos(phase+band*.84)+pitch;
    const c=Math.cos(tilt),s=Math.sin(tilt);
    ctx.save();ctx.rotate(phase*(band%2?1:-1)+band*.88);
    const radius=216-band*12;
    for(let i=0;i<300;i++){
      const a=i/300*tau, x=Math.cos(a),y=Math.sin(a);
      const depth=y*s;
      const light=Math.pow(.5+.5*Math.cos(a*3+phase+band*.44),5);
      const z=1+depth*.11;
      const size=.61+.58*light+.28*depth;
      ctx.fillStyle=band%2?'#8ddfcf':'#accdda';
      ctx.globalAlpha=Math.min(1,.26+.21*depth+.52*light);
      for(let j=0;j<4;j++){
        const d=(radius+j*2.7)*z;
        ctx.fillRect(x*d,c*y*d,size,size);
      }
    }
    const a=phase*2+band*1.1;
    const d=(radius+5)*(1+.11*Math.sin(a)*s);
    ctx.globalAlpha=.95;ctx.fillStyle='#abffdf';ctx.beginPath();
    ctx.arc(Math.cos(a)*d,c*Math.sin(a)*d,2.4,0,tau);ctx.fill();
    ctx.restore();
  }
  ctx.globalCompositeOperation='source-over';
  const core=ctx.createRadialGradient(-21,-37,3,0,0,63);
  core.addColorStop(0,'#244449');core.addColorStop(.93,'#061217');core.addColorStop(.98,'#163035');core.addColorStop(1,'#8dcac6');
  ctx.fillStyle=core;ctx.beginPath();ctx.arc(0,0,63,0,tau);ctx.fill();
  ctx.restore();
}
