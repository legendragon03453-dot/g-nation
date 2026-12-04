"""Tira o fundo branco das fotos de packshot das peças (site é preto).

Uso (Pillow, numpy, scipy):
  python3 scripts/recortar-fundo.py ARQ.jpg [...]        # lê de $ORIG, grava em $OUT
  ORIG=pasta-das-originais OUT=public/assets/recortes python3 scripts/recortar-fundo.py ...
  OPEN=7 ...  limpeza mais forte de filetes (só p/ peça sem partes finas, ex.: anel)

O fundo é a região lisa (sem textura) da cor da borda; a cravação branca
tem textura e fica. Saída: WebP com transparência, quadrado, peça centrada.
Depois de gerar, rode `node scripts/listar-recortes.mjs` pra atualizar
src/data/recortes.js.
"""
import sys,os,numpy as np
ORIG=os.environ.get("ORIG","orig")
OUT=os.environ.get("OUT","public/assets/recortes")
OPEN=int(os.environ.get("OPEN","2"))
from PIL import Image
from scipy import ndimage as nd
def recorta(path, out, maxl=1400):
    im=Image.open(path).convert("RGB")
    if max(im.size)>maxl: im.thumbnail((maxl,maxl),Image.LANCZOS)
    a=np.asarray(im).astype(np.float32); h,w,_=a.shape
    b=max(4,min(h,w)//60)
    borda=np.concatenate([a[:b].reshape(-1,3),a[-b:].reshape(-1,3),a[:,:b].reshape(-1,3),a[:,-b:].reshape(-1,3)])
    bg=np.median(borda,0)
    dist=np.sqrt(((a-bg)**2).sum(2))
    g=a.mean(2)
    m=nd.uniform_filter(g,5); m2=nd.uniform_filter(g*g,5)
    std=np.sqrt(np.clip(m2-m*m,0,None))
    cand=(dist<22)&(std<4)
    cand=nd.binary_opening(cand,iterations=1)
    lab,n=nd.label(cand)
    sizes=nd.sum(cand,lab,range(1,n+1))
    edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    keep=np.zeros(n+1,bool)
    for i,s in enumerate(sizes,1):
        if i in edge or s>h*w*0.004: keep[i]=True
    fundo=keep[lab]
    sat=a.max(2)-a.min(2)
    sombra=(std<2.5)&(sat<14)&(dist<70)&~fundo
    sl,sn=nd.label(sombra)
    if sn:
        viz=nd.binary_dilation(fundo,iterations=2)
        toca=np.unique(sl[viz&sombra]); toca=toca[toca>0]
        ss=nd.sum(sombra,sl,range(1,sn+1))
        okm=np.zeros(sn+1,bool)
        for t in toca:
            if ss[t-1]>h*w*0.002: okm[t]=True
        fundo=fundo|okm[sl]
    fg=~fundo
    op=nd.binary_opening(fg,iterations=OPEN)
    fundo=fundo|(fg&~nd.binary_dilation(op,iterations=OPEN+1))
    fl,fn=nd.label(~fundo)
    if fn>1:
        fs=nd.sum(~fundo,fl,range(1,fn+1))
        lixo=np.zeros(fn+1,bool); lixo[1:]=(fs<h*w*0.0008)|(fs<fs.max()*0.03)
        fundo=fundo|lixo[fl]
        fl,fn=nd.label(~fundo)
        if fn>1:
            fs=nd.sum(~fundo,fl,range(1,fn+1)); maior=int(np.argmax(fs))+1
            for k,sl_ in enumerate(nd.find_objects(fl),1):
                if k==maior or sl_ is None: continue
                caixa=(sl_[0].stop-sl_[0].start)*(sl_[1].stop-sl_[1].start)
                if fs[k-1]/max(caixa,1)<0.06: fundo[sl_]|=(fl[sl_]==k)
    # alpha suave numa faixa em volta do fundo
    band=nd.binary_dilation(fundo,iterations=3)&~fundo
    alpha=np.ones((h,w),np.float32); alpha[fundo]=0
    soft=np.clip((dist-10)/70,0,1)
    alpha[band]=soft[band]
    alpha=nd.gaussian_filter(alpha,0.6); alpha[fundo&(nd.binary_erosion(fundo,iterations=2))]=0
    # descontamina a cor do branco nas bordas
    aa=np.clip(alpha,1e-3,1)[...,None]
    fg=np.clip((a-(1-aa)*bg)/aa,0,255)
    rgba=np.dstack([fg,alpha*255]).astype(np.uint8)
    # corta o excesso transparente e centraliza em quadrado com respiro
    ys,xs=np.where(alpha>0.05)
    y0,y1,x0,x1=ys.min(),ys.max(),xs.min(),xs.max()
    crop=Image.fromarray(rgba).crop((x0,y0,x1+1,y1+1))
    lado=int(max(crop.size)*1.12)
    tela=Image.new("RGBA",(lado,lado),(0,0,0,0))
    tela.paste(crop,((lado-crop.size[0])//2,(lado-crop.size[1])//2))
    tela.save(out,"WEBP",quality=86,method=6)
    return tela
if __name__=="__main__":
    for f in sys.argv[1:]:
        t=recorta(os.path.join(ORIG,f),os.path.join(OUT,os.path.splitext(f)[0]+".webp"))
