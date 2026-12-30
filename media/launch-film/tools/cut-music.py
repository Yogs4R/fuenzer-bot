import subprocess
SR=48000;B=1.92;T0=0.92
src='/root/.cache/huashu-motion/music/tracks/playful-spark.mp3'
import numpy as np
raw=subprocess.run(['ffmpeg','-v','error','-i',src,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout
a=np.frombuffer(raw,dtype=np.float32).reshape(-1,2)
N=int(26*B*SR)+SR
out=np.zeros((N,2),np.float32)
# (film bar, track bar, bars, gain)
parts=[(0,57,2,1),(2.5,31.5,1.5,1.25),(4,3,3,1),(7,7,8,1),(15,55,2,1),(17.5,32.5,2.5,1.2),(20,35,2,1),(22,70,4,1)]
xf=int(.012*SR)
for fb,tb,n,g in parts:
    s=int((T0+tb*B)*SR)-xf; d=int(fb*B*SR)-xf; L=int(n*B*SR)+2*xf
    tail = 0
    if (fb,) in [(22,)]: tail=int(.9*SR)
    seg=a[s:s+L+tail].copy()*g
    off=0
    if d<0: seg=seg[-d:];off=-d;d=0
    w=np.ones(len(seg),np.float32)
    if d>0: w[:2*xf]=np.linspace(0,1,2*xf)
    if fb in(2.5,17.5): k=int(.25*SR); w[:k]=np.linspace(0,1,k)
    if tail: k=int(2.2*SR); w[-k:]*=np.linspace(1,0,k)**1.5
    else: w[-2*xf:]*=np.linspace(1,0,2*xf)
    out[d:d+len(seg)]+=seg*w[:,None]
# hard stops: a short echo tail so the cut rings instead of clicking
rng=np.random.default_rng(7)
for bar in (2,17):
    p=int(bar*B*SR); n=int(1.1*SR); srcseg=out[p-int(.24*SR):p].mean(1)
    ir=rng.standard_normal((n,2))*np.exp(-np.arange(n)/SR*5.5)[:,None]
    f=2*(n+len(srcseg))
    for c in(0,1):
        wet=np.fft.irfft(np.fft.rfft(srcseg,f)*np.fft.rfft(ir[:,c],f),f)[len(srcseg):len(srcseg)+n]
        wet=np.convolve(wet,np.ones(9)/9,'same'); wet*=.16/np.abs(wet).max()
        out[p:p+n,c]+=wet
# land the last bar softly, inside the film
e=int(49.85*SR); k=int(1.75*SR); out[e-k:e]*=np.linspace(1,0,k)[:,None]**1.3; out[e:]=0
out*=.89/np.abs(out).max()
p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-c:a','libmp3lame','-b:a','224k','film-cut.mp3'],input=out.astype(np.float32).tobytes())
r=[20*np.log10(np.sqrt((out[int(i*B*SR):int((i+1)*B*SR)]**2).mean())+1e-9) for i in range(26)]
print([round(float(x),1) for x in r])
