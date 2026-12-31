// Draw in orb-radius units so the particle field stays crisp at each density.
function animateOrb(canvas, motion) {
  const ctx = canvas.getContext('2d'), tau = Math.PI*2
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let seed=271, last=-100, frame
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const stars=Array.from({length:520},()=>[rand()*10-5,rand()*3.8-1.9,rand()])
  function draw(time){
    if(!canvas.isConnected) return
    if(motion && !reduce.matches) frame=requestAnimationFrame(draw)
    if(time-last<40) return
    last=time
    const ratio=Math.min(2,devicePixelRatio)
    const w=Math.round(canvas.clientWidth*ratio), h=Math.round(canvas.clientHeight*ratio)
    if(w!==canvas.width || h!==canvas.height){canvas.width=w;canvas.height=h}
    const r=h*.262,t=time*.00045
    ctx.setTransform(r,0,0,r,w/2,h/2)
    ctx.clearRect(-w/r,-3,2*w/r,6)
    ctx.globalCompositeOperation='lighter'
    for(const [x,y,s] of stars){
      ctx.fillStyle='rgba(92,175,255,'+s*Math.max(0,1-Math.abs(y)/1.9)*(.65+.3*Math.sin(t+35*x))+')'
      ctx.fillRect(x,y,.006+.014*s,.006+.014*s)
    }
    for(let i=-1;i<=1;i++){
      const a=i*.23+.04*Math.cos(t),b=2.1+i*.3
      ctx.beginPath()
      ctx.ellipse(0,0,b,.47,a,0,tau)
      ctx.strokeStyle='#338aff55';ctx.lineWidth=.005;ctx.stroke()
      const x=b*Math.cos(t+i*2),y=.47*Math.sin(t+i*2)
      ctx.fillStyle='#80eaff';ctx.beginPath()
      ctx.arc(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),.019,0,tau);ctx.fill()
    }
    const glow=ctx.createRadialGradient(0,0,0,0,0,1.45)
    for(const [p,c] of [[0,'#184fee77'],[.52,'#0642e788'],[.66,'#008cffaa'],[.69,'#19cfffbb'],[.71,'#075aff66'],[1,'#004aff00']])glow.addColorStop(p,c)
    ctx.fillStyle=glow;ctx.fillRect(-1.5,-1.5,3,3)
    for(let j=0;j<100;j++){
      const f=j/99,u=f*tau
      ctx.beginPath()
      for(let k=0;k<=180;k++){
        const a=k*tau/180
        const d=.81+.13*Math.sin(3*a+t+u)+.065*Math.sin(5*a-t+2*u)
        const x=Math.cos(a)*d,y=Math.sin(a)*d
        if(!k)ctx.moveTo(x,y);else ctx.lineTo(x,y)
      }
      ctx.strokeStyle=j%5?'#1269fe30':'#71edff83';ctx.lineWidth=.005;ctx.stroke()
    }
    for(let j=0;j<52;j++){
      const v=j/51
      ctx.beginPath()
      for(let k=0;k<=120;k++){
        const x=k/60-1
        const y=Math.sqrt(1-x*x)*(.44*Math.sin(x*4+t+v*2)+.14*Math.cos(7*x-t)+.6*(v-.5))
        ctx.lineTo(x,y)
        if((k+j)%4===0){ctx.fillStyle='#55cbffb0';ctx.fillRect(x,y,.012,.012)}
      }
      ctx.strokeStyle='#338aff29';ctx.lineWidth=.005;ctx.stroke()
    }
  }
  function reset(){cancelAnimationFrame(frame);last=-100;draw(performance.now())}
  const observer=new ResizeObserver(reset)
  observer.observe(canvas);reduce.addEventListener('change',reset)
  return ()=>{observer.disconnect();reduce.removeEventListener('change',reset);cancelAnimationFrame(frame)}
}
