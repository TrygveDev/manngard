# The sounds of the scenes, all made here from noise and tones: dry, close, short.  python sounds.py <dl folder> <audio folder>
import numpy as np, json, subprocess, wave, sys
SR=32000; R=np.random.default_rng(7); T=lambda d: np.arange(int(d*SR))/SR
def band(x,lo,hi): F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(F*(1/(1+(lo/np.maximum(f,1))**6)/(1+(f/hi)**6))**.5,len(x))
def nz(d,lo,hi): x=band(R.standard_normal(int(d*SR)),lo,hi); return x/np.abs(x).max()
def env(d,a,dec): t=T(d); return np.minimum(1,t/a)*np.exp(-np.maximum(0,t-a)/dec)
def put(b,x,at,g=1): i=int(at*SR); n=max(0,min(len(x),len(b)-i)); b[i:i+n]+=x[:n]*g
B=lambda d: np.zeros(int(d*SR))
def zipper(d,up): # teeth passing the slider: a row of tiny clicks that speeds up and slows down
    b=B(d+.15); t=0
    while t<d:
        u=t/d; rate=95+230*np.sin(np.pi*min(1,u*1.05))**.8*up; put(b,nz(.006,1800,9000)*env(.006,.0004,.0013),t,(.35+.65*np.sin(np.pi*u))*R.uniform(.6,1)); t+=1/rate*R.uniform(.92,1.08)
    put(b,nz(d,900,5200)*np.sin(np.pi*np.linspace(0,1,int(d*SR)))**.7*.16,0); put(b,nz(.03,1200,5000)*env(.03,.001,.006),d,.7); return b
def ting(f,d,g=1): # cutlery touched by cutlery: a few loose partials, the high ones die first
    t=T(d); x=sum(a*np.sin(2*np.pi*f*k*(1+R.uniform(-.004,.004))*t+R.uniform(0,6))*np.exp(-t/(d*s)) for k,a,s in [(1,1,.24),(2.76,.62,.15),(5.4,.34,.08)] if f*k<SR/2.2)*np.minimum(1,t/.0012); return (x+nz(d,3000,11000)*env(d,.0005,.0025)*.22)*g
def two(a,b,at): x=B(.65); put(x,ting(a,.4),0); put(x,ting(b,.3,.6),at); return x
def keys():
    b=B(.5); t=0
    for i in range(6): put(b,ting(R.uniform(3300,5600),.22,R.uniform(.3,.8)),t); t+=R.uniform(.018,.07)
    return b
def cloth(d): x=nz(d,350,4200); return x*np.interp(T(d),np.linspace(0,d,14),R.uniform(.1,1,14))*np.sin(np.pi*np.linspace(0,1,len(x)))**.6
def rip(): # plastic tape giving way: stretch, snap, flutter
    b=B(.9); put(b,nz(.16,1500,6500)*np.linspace(0,1,int(.16*SR))**2*.35,0); put(b,nz(.05,500,9000)*env(.05,.0006,.007),.16); put(b,np.sin(2*np.pi*np.cumsum(420*np.exp(-T(.08)/.03)+90)/SR)*env(.08,.001,.018),.16,.5); t=.21
    for i in range(9): put(b,nz(.03,700,5200)*env(.03,.002,.008),t,.42*.8**i); t+=.032+.006*i+R.uniform(-.004,.004)
    return b
def flutter():
    b=B(1.1); t=.02
    for i in range(16): put(b,nz(.028,600,4800)*env(.028,.003,.008),t,(.25+.75*np.sin(np.pi*(i+.5)/16))*R.uniform(.55,1)); t+=R.uniform(.04,.062)
    return b
def boot(): # a rubber boot put down in wet leaves
    b=B(.42); t=T(.14); put(b,np.sin(2*np.pi*(62+38*np.exp(-t/.02))*t)*env(.14,.003,.035),.03,.9); put(b,nz(.2,180,1900)*env(.2,.004,.045),.028,.55); put(b,nz(.12,1500,6000)*env(.12,.01,.03),.05,.16); put(b,nz(.16,250,1300)*env(.16,.05,.05),.2,.14); return b
def scrape(): # plastic chair legs over roots, then they are put down
    b=B(.75); t=.02
    while t<.5: put(b,nz(.02,350,2600)*env(.02,.001,.005)+np.sin(2*np.pi*R.uniform(300,340)*T(.02))*env(.02,.001,.006)*.6,t,R.uniform(.3,1)*np.sin(np.pi*(t/.52))); t+=R.uniform(.006,.022)
    put(b,nz(.08,140,1500)*env(.08,.002,.018),.54,1); put(b,nz(.08,140,1700)*env(.08,.002,.015),.6,.5); return b
def tin(): # a steel cup turned over on wood
    b=B(.6); put(b,ting(1420,.32,.7),.02); put(b,nz(.05,200,1600)*env(.05,.001,.012),.02,.9); put(b,ting(1190,.2,.35),.11); put(b,nz(.03,250,1700)*env(.03,.001,.009),.11,.5); put(b,nz(.4,500,3600)*env(.4,.03,.09),.12,.1); return b
def pencil(k): # graphite back and forth over paper on a board
    b=B(k*.12+.1); t=.01
    for i in range(k): d=R.uniform(.075,.1); w=np.sin(np.pi*np.linspace(0,1,int(d*SR))); put(b,nz(d,1600,7200)*w**.6+nz(d,240,700)*w*.45,t,R.uniform(.7,1)); t+=d+R.uniform(.01,.03)
    return b
def paper():
    b=B(.6)
    for i in range(34): t=R.uniform(0,.42); put(b,nz(.012,1300,8500)*env(.012,.0005,.003),t,R.uniform(.2,1)*np.sin(np.pi*(t+.04)/.5))
    put(b,cloth(.5)*.3,0); return b
S={'zip':[zipper(1.05,1),zipper(.8,.85)],'clink':[ting(2350,.5),ting(3010,.45),ting(1880,.6),two(2650,3400,.07),keys(),keys()],'rip':[rip()],'flutter':[flutter()],'boot':[boot(),boot()],'scrape':[scrape()],'tin':[tin()],'pencil':[pencil(4),pencil(3)],'paper':[paper()],'cloth':[cloth(.55),cloth(.42)]}
LV={'zip':.42,'clink':.4,'rip':.5,'flutter':.4,'boot':.6,'scrape':.5,'tin':.45,'pencil':.36,'paper':.36,'cloth':.34}; out=[B(.05)]; pos=len(out[0]); J={}; rep=[]
for k,L in S.items():
    J[k]=[]
    for x in L:
        x=x/np.abs(x).max()*LV[k]; f=min(len(x),160); x[-f:]*=np.linspace(1,0,f); J[k].append([round(pos/SR,4),round(len(x)/SR,4)]); g=B(.1); out+=[x,g]; pos+=len(x)+len(g)
        e=np.abs(x); F=np.abs(np.fft.rfft(x))**2; fr=np.fft.rfftfreq(len(x),1/SR); w=int(.05*SR); rms=max(np.sqrt(np.mean(x[i:i+w]**2)) for i in range(0,max(1,len(x)-w),w//2)); rep.append(f"{k:8} {len(x)/SR:.2f}s peak {20*np.log10(e.max()):.0f} dB  loudest 50 ms {20*np.log10(rms):.0f} dB  to peak {e.argmax()/SR*1000:.0f} ms  middle {fr[np.searchsorted(np.cumsum(F),F.sum()/2)]:.0f} Hz")
dl,au=sys.argv[1:3]; a=np.concatenate(out)
with wave.open(dl+'/scenes.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype('<i2').tobytes())
json.dump(J,open(au+'/scenes.json','w'),separators=(',',':')); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',dl+'/scenes.wav','-compression_level','12',au+'/scenes.flac'],check=True); print('\n'.join(rep)); print(round(len(a)/SR,1),'s')
