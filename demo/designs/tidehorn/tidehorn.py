import bpy, sys, math, numpy as np
from mathutils import Vector, noise
args = sys.argv[sys.argv.index("--")+1:]
W = int(args[0]); SPP = int(args[1]); OUT = args[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
rng = np.random.default_rng(4)

def mesh(name, V, F, attrs=None, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], F.tolist()); m.update()
    for k, a in (attrs or {}).items():
        a = np.asarray(a, dtype=np.float32)
        if a.ndim == 1:
            at = m.attributes.new(k, 'FLOAT', 'POINT'); at.data.foreach_set("value", a)
        else:
            at = m.attributes.new(k, 'FLOAT_COLOR', 'POINT'); at.data.foreach_set("color", np.c_[a, np.ones(len(a))].astype(np.float32).ravel())
    if smooth: m.polygons.foreach_set("use_smooth", [True]*len(m.polygons))
    o = bpy.data.objects.new(name, m); S.collection.objects.link(o); return o

def grid_faces(n, k, closed):
    i, j = np.meshgrid(np.arange(n-1), np.arange(k if closed else k-1), indexing="ij")
    j2 = (j+1) % k
    return np.stack([i*k+j, i*k+j2, (i+1)*k+j2, (i+1)*k+j], -1).reshape(-1, 4)

ctrl = np.array([[-.42,-.95,1.02],[-.12,-.62,1.10],[.34,-.30,.94],[.66,0,.45],[.42,.18,-.05],[-.18,.12,-.32],[-.62,-.10,-.66],[-.40,-.22,-1.10],[.12,-.12,-1.22],[.5,.05,-1.05]])
def spline(P, n):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1)**.5)]
    from numpy.linalg import solve
    N = len(P); h = np.diff(d); A = np.zeros((N,N)); B = np.zeros((N,3)); A[0,0]=A[-1,-1]=1
    for i in range(1,N-1):
        A[i,i-1]=h[i-1]; A[i,i]=2*(h[i-1]+h[i]); A[i,i+1]=h[i]; B[i]=6*((P[i+1]-P[i])/h[i]-(P[i]-P[i-1])/h[i-1])
    M = solve(A,B); x = np.linspace(0,d[-1],n); i = np.clip(np.searchsorted(d,x)-1,0,N-2); H=h[i][:,None]; a=(d[i+1]-x)[:,None]; b=(x-d[i])[:,None]
    return M[i]*a**3/(6*H)+M[i+1]*b**3/(6*H)+(P[i]/H-M[i]*H/6)*a+(P[i+1]/H-M[i+1]*H/6)*b
n, k = 1500, 300
C = spline(ctrl, 6000); L = np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]
t = np.linspace(0,1,n); C = np.stack([np.interp(t*L[-1], L, C[:,i]) for i in range(3)],1); LEN = L[-1]
T = np.gradient(C, axis=0); T /= np.linalg.norm(T,axis=1)[:,None]
up = np.zeros_like(T); u0 = np.array([.15,-.45,1.]); u0 -= T[0]*u0.dot(T[0]); up[0]=u0/np.linalg.norm(u0)
for i in range(1,n):
    v = up[i-1]-T[i]*up[i-1].dot(T[i]); up[i]=v/np.linalg.norm(v)
side = np.cross(T, up)
r = np.interp(t, [0,.012,.035,.07,.11,.17,.28,.45,.62,.8,.93,1], [.004,.082,.140,.192,.225,.245,.25,.225,.175,.115,.07,.05])
ker = np.hanning(41); ker/=ker.sum(); r = np.convolve(np.pad(r,20,'edge'),ker,'valid')
th = np.linspace(0,2*np.pi,k,endpoint=False)
tt, hh = np.meshgrid(t, th, indexing="ij")
rows = 62; around = 26
a = tt*rows; b = hh/(2*np.pi)*around
def scale_h(a,b):
    best = np.zeros_like(a); edge = np.zeros_like(a)
    for s in (0,1):
        for base in (0,2):
            aa = a - s; row = np.floor(aa/2)*2 + s
            da = a-row; bb = b + .5*((row/1)%2); db = bb-np.floor(bb)-.5
            d = np.sqrt((da/2.0)**2*1.0+(db/.62)**2)
            hgt = np.where(d<1, (.35+.65*(da/2))*(1-d**6), 0)
            e = np.where((d<1), np.clip((d-.72)/.2,0,1), 0)
            m = hgt>best; best=np.where(m,hgt,best); edge=np.where(m,e,edge)
    return best, edge
sh, se = scale_h(a,b)
body = np.clip((tt-.125)/.03,0,1)*np.clip((.985-tt)/.03,0,1)
belly = np.clip((-np.cos(hh)-.35)/.4,0,1)
sh *= body*(1-.6*belly); se *= body
R = r[:,None]*(1+.055*sh)
wid = np.interp(t,[0,.05,.12,1],[1.18,1.12,1.0,.88])[:,None]; hei = np.interp(t,[0,.05,.14,.3,1],[.72,.86,1.04,1.1,1.05])[:,None]
gill = np.exp(-((tt-(.118+.018*np.cos(2*hh)))/.0045)**2)*np.clip(np.abs(np.sin(hh))*1.4-.2,0,1)
R = R*(1-.07*gill)
P = (C-T*0)[:,None,:]+ (np.sin(hh)*R*wid)[...,None]*side[:,None,:]+(np.cos(hh)*R*hei)[...,None]*up[:,None,:]
def fbm(x):
    return np.array([noise.fractal(Vector(p),1.0,2.0,4) for p in x])
gx = np.stack([tt[::6,::6]*9, np.cos(hh[::6,::6])*1.1, np.sin(hh[::6,::6])*1.1],-1).reshape(-1,3)
pat = fbm(gx).reshape(tt[::6,::6].shape); pat = np.repeat(np.repeat(pat,6,0),6,1)[:n,:k]
kk=np.hanning(13); kk/=kk.sum()
pat = np.apply_along_axis(lambda v:np.convolve(np.pad(v,6,'wrap'),kk,'valid'),1,pat); pat=np.apply_along_axis(lambda v:np.convolve(np.pad(v,6,'edge'),kk,'valid'),0,pat)
red = np.clip((pat*1.6+.12*np.cos(hh)+.10-belly*.6)/.05,0,1)
head_mark = np.clip((.045-np.sqrt((tt-.055)**2+(.018*np.arcsin(np.clip(np.sin(hh),-1,1)))**2*1.4))/.006,0,1)*(np.cos(hh)>.2)
red = np.maximum(red*(tt>.1), head_mark)
pearl=np.array([.93,.90,.86]); verm=np.array([.80,.045,.012]); gold=np.array([1.,.62,.18])
col = pearl*(1-red[...,None])+verm*red[...,None]
V = P.reshape(-1,3); F = grid_faces(n,k,True)
koi = mesh("koi", V, F, {"col":col.reshape(-1,3),"edge":se.ravel(),"red":red.ravel()})

def ribbon(name, root, dirs, length, waves, seed, m=90, curl=(0,0,0)):
    q=len(root); s=np.linspace(0,1,m); r2=np.random.default_rng(seed); ph=r2.uniform(0,6.28,4)
    pts=np.zeros((q,m,3)); w=np.linspace(0,1,q)
    nrm=np.array([0,-1.,0])
    for j,sj in enumerate(s):
        off=sum(np.sin(w*f*6.28+ph[i]+sj*g)*amp for i,(f,g,amp) in enumerate(waves))*sj**1.3
        pts[:,j]=root+dirs*(length*sj)[:,None]+nrm*(off[:,None])+np.array(curl)*sj**2
    ww,ss=np.meshgrid(w,s,indexing="ij")
    return mesh(name, pts.reshape(-1,3), grid_faces(q,m,False), {"ray":ww.ravel(),"far":ss.ravel()})
def nz(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
fins=[]
def fan(name, at, base, spread, length, seed, out, width=.05, q=220, curl=(0,0,0), waves=((2.3,2.4,.10),(5.1,3.6,.045),(11,5,.012))):
    w=np.linspace(-1,1,q); base=nz(np.array(base,float)); out=nz(np.array(out,float)-base*np.dot(out,base))
    d=nz(base[None]*np.cos(w*spread)[:,None]+out[None]*np.sin(w*spread)[:,None])
    root=np.array(at)[None]+out[None]*(w*width)[:,None]
    ln=length*(.78+.22*np.abs(w)**1.5+.05*np.sin(w*17)+.03*np.sin(w*41))
    fins.append(ribbon(name,root,d,ln,waves,seed,curl=curl))
e=n-6
fan("tail1",C[e],T[e]+np.array([.1,0,.55]),1.05,1.05,1,[-.5,0,1],.05,300,curl=(.0,-.2,.35))
fan("tail2",C[e]+[0,.05,0],T[e]+np.array([.2,0,-.2]),.8,.8,2,[-.4,0,1],.05,240,curl=(-.1,.2,-.1))
g=int(.155*n)
fan("pecL",C[g]-side[g]*r[g]*.85*np.sign(side[g][0])*-1,np.array([.9,-.35,.25]),.62,.72,3,[-.2,0,1],.05,200,curl=(0,-.15,-.35))
fan("pecR",C[g]+side[g]*r[g]*.85*np.sign(side[g][0])*-1,np.array([-.85,-.45,-.55]),.62,.78,5,[-.4,0,1],.05,200,curl=(-.1,-.1,-.3))
g2=int(.55*n)
fan("pelv",C[g2]-up[g2]*r[g2]*.8,-up[g2]*.8+T[g2]*.7,.45,.5,7,T[g2],.05,140,curl=(0,-.1,-.12))
i0,i1=int(.2*n),int(.62*n); idx=np.linspace(i0,i1,420).astype(int); w=np.linspace(0,1,420)
ln=.40*np.sin(np.clip(w*1.03,0,1)*np.pi)**.55*(1-.35*w)+.02*np.sin(w*90)
fins.append(ribbon("dorsal",C[idx]+up[idx]*(r[idx]*.98)[:,None],nz(up[idx]+T[idx]*.75),ln,((3,2,.05),(9,4,.02)),9))

def tube(name, pts, rad, mat=None):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=8; cu.resolution_u=16
    sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for bp,p,rr in zip(sp.bezier_points,pts,rad): bp.co=p; bp.radius=rr; bp.handle_left_type=bp.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu); S.collection.objects.link(o); return o
golds=[]
def at(tv,ang,lift=1.0):
    i=int(tv*n); return C[i]+side[i]*math.sin(ang)*r[i]*lift+up[i]*math.cos(ang)*r[i]*lift*.95, i
for sgn in (-1,1):
    p,i=at(.092,sgn*.55,.95); o=nz(up[i]*1.0+side[i]*sgn*.75+T[i]*.55)
    A=[p, p+o*.20+T[i]*.03, p+o*.36+T[i]*.16+up[i]*.05, p+o*.45+T[i]*.36+up[i]*.16, p+o*.47+T[i]*.50+up[i]*.34]
    golds.append(tube("horn",A,[.030,.026,.020,.012,.001]))
    b0=(A[1]+A[2])/2+0*o; golds.append(tube("tine",[b0,b0+up[i]*.14-T[i]*.02+side[i]*sgn*.03,b0+up[i]*.26+T[i]*.03+side[i]*sgn*.02],[.017,.011,.001]))
    b1=np.array(A[3]); golds.append(tube("tine",[b1,b1+side[i]*sgn*.10+up[i]*.03,b1+side[i]*sgn*.19+up[i]*.12],[.011,.007,.001]))
    p,i=at(.018,sgn*1.7,.9); q=[p,p+side[i]*sgn*.17-up[i]*.10-T[i]*.05,p+side[i]*sgn*.34-up[i]*.10+T[i]*.12,p+side[i]*sgn*.42-up[i]*.30+T[i]*.30,p+side[i]*sgn*.60-up[i]*.34+T[i]*.55]
    golds.append(tube("barbel",q,[.014,.012,.009,.006,.0008]))
eyes=[]
for sgn in (-1,1):
    p,i=at(.060,sgn*1.12,.93); nn=nz(side[i]*sgn*math.sin(1.12)+up[i]*math.cos(1.12)*.9)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=48,radius=.044,location=p); o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector(nn).to_track_quat('Z','Y'); bpy.ops.object.shade_smooth(); eyes.append(o)
    bpy.ops.mesh.primitive_torus_add(major_radius=.043,minor_radius=.008,major_segments=64,location=Vector(p)+Vector(nn)*.012); o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector(nn).to_track_quat('Z','Y'); bpy.ops.object.shade_smooth(); golds.append(o)

for sgn in (-1,1):
    pts=[]
    for tv,ang,lf in ((.030,.95,1.0),(.045,.80,1.10),(.064,.74,1.13),(.085,.80,1.08),(.108,.98,1.0)): pts.append(at(tv,sgn*ang,lf)[0])
    golds.append(tube("brow",pts,[.002,.013,.018,.013,.002]))
    pts=[at(tv,sgn*ang,1.005)[0] for tv,ang in ((.006,.2),(.012,1.5),(.026,1.95),(.044,2.12),(.056,2.02))]
    golds.append(tube("lip",pts,[.006,.007,.007,.006,.001]))
pearls=[]
for _ in range(90):
    x,z=rng.uniform(-1.25,1.25),rng.uniform(-1.75,1.75); y=rng.uniform(-1.3,.9); s=.006+.032*rng.random()**4
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,radius=s,location=(x,y,z)); o=bpy.context.object; bpy.ops.object.shade_smooth(); pearls.append(o)

def material(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; return m, m.node_tree.nodes, m.node_tree.links
def attr(N,nm):
    a=N.new('ShaderNodeAttribute'); a.attribute_name=nm; return a
m_koi,N,Lk=material("koi"); p=N['Principled BSDF']; c=attr(N,'col'); ed=attr(N,'edge')
mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs['B'].default_value=(1.0,.56,.13,1)
mul=N.new('ShaderNodeMath'); mul.operation='MULTIPLY'; mul.inputs[1].default_value=.85
Lk.new(ed.outputs['Fac'],mul.inputs[0]); Lk.new(mul.outputs[0],mx.inputs['Factor']); Lk.new(c.outputs['Color'],mx.inputs['A']); Lk.new(mx.outputs['Result'],p.inputs['Base Color'])
Lk.new(mul.outputs[0],p.inputs['Metallic']); p.inputs['Roughness'].default_value=.24; p.inputs['Coat Weight'].default_value=1; p.inputs['Coat Roughness'].default_value=.04
p.inputs['Subsurface Weight'].default_value=.12; p.inputs['Subsurface Radius'].default_value=(.1,.03,.02); p.inputs['Subsurface Scale'].default_value=.2
p.inputs['Thin Film Thickness'].default_value=380; p.inputs['Thin Film IOR'].default_value=1.35
koi.data.materials.append(m_koi)
m_fin,N,Lk=material("fin"); out=N['Material Output']; p=N['Principled BSDF']
ray=attr(N,'ray'); far=attr(N,'far')
wv=N.new('ShaderNodeMath'); wv.operation='MULTIPLY'; wv.inputs[1].default_value=230; Lk.new(ray.outputs['Fac'],wv.inputs[0])
sn=N.new('ShaderNodeMath'); sn.operation='SINE'; Lk.new(wv.outputs[0],sn.inputs[0])
mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.55; mr.inputs['From Max'].default_value=1; Lk.new(sn.outputs[0],mr.inputs['Value'])
ramp=N.new('ShaderNodeValToRGB'); Lk.new(far.outputs['Fac'],ramp.inputs[0]); el=ramp.color_ramp.elements
el[0].color=(.85,.05,.012,1); el[1].color=(1,.93,.82,1); x=el.new(.34); x.color=(1,.20,.04,1); x=el.new(.68); x.color=(1,.70,.36,1)
Lk.new(ramp.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=.3; p.inputs['Coat Weight'].default_value=.6
p.inputs['Thin Film Thickness'].default_value=450; p.inputs['Thin Film IOR'].default_value=1.4
bump=N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.5; bump.inputs['Distance'].default_value=.01; Lk.new(sn.outputs[0],bump.inputs['Height']); Lk.new(bump.outputs[0],p.inputs['Normal'])
tl=N.new('ShaderNodeBsdfTranslucent'); Lk.new(ramp.outputs[0],tl.inputs[0]); ms=N.new('ShaderNodeMixShader'); ms.inputs[0].default_value=.5; Lk.new(p.outputs[0],ms.inputs[1]); Lk.new(tl.outputs[0],ms.inputs[2])
tr=N.new('ShaderNodeBsdfTransparent'); m2=N.new('ShaderNodeMixShader'); al=N.new('ShaderNodeMath'); al.operation='MULTIPLY_ADD'
fade=N.new('ShaderNodeMapRange'); fade.inputs['From Min'].default_value=.1; fade.inputs['From Max'].default_value=1; fade.inputs['To Min'].default_value=.95; fade.inputs['To Max'].default_value=.30; Lk.new(far.outputs['Fac'],fade.inputs['Value'])
al.inputs[1].default_value=.55; Lk.new(mr.outputs[0],al.inputs[0]); Lk.new(fade.outputs[0],al.inputs[2]); al.use_clamp=True
Lk.new(al.outputs[0],m2.inputs[0]); Lk.new(tr.outputs[0],m2.inputs[1]); Lk.new(ms.outputs[0],m2.inputs[2]); Lk.new(m2.outputs[0],out.inputs['Surface'])
for f in fins: f.data.materials.append(m_fin)
m_gold,N,_=material("gold"); p=N['Principled BSDF']; p.inputs['Base Color'].default_value=(1,.60,.17,1); p.inputs['Metallic'].default_value=1; p.inputs['Roughness'].default_value=.16
for o in golds: o.data.materials.append(m_gold)
m_eye,N,Lk=material("eye"); p=N['Principled BSDF']; tc=N.new('ShaderNodeTexCoord'); sx=N.new('ShaderNodeSeparateXYZ'); Lk.new(tc.outputs['Object'],sx.inputs[0]); rp=N.new('ShaderNodeValToRGB'); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.012; mr.inputs['From Max'].default_value=.044; Lk.new(sx.outputs['Z'],mr.inputs['Value']); Lk.new(mr.outputs[0],rp.inputs[0])
el=rp.color_ramp.elements; el[0].color=(.02,.005,.002,1); el[1].color=(0,0,0,1); x=el.new(.25); x.color=(.9,.16,.0,1); x=el.new(.66); x.color=(1,.72,.12,1); x=el.new(.76); x.color=(0,0,0,1)
Lk.new(rp.outputs[0],p.inputs['Base Color']); Lk.new(rp.outputs[0],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=1.2; p.inputs['Roughness'].default_value=.03; p.inputs['Coat Weight'].default_value=1
for o in eyes: o.data.materials.append(m_eye)
m_p,N,_=material("drop"); p=N['Principled BSDF']; p.inputs['Transmission Weight'].default_value=1; p.inputs['Roughness'].default_value=.02; p.inputs['IOR'].default_value=1.33
for o in pearls: o.data.materials.append(m_p)

def area(loc,size,power,colr,target=(0,0,0)):
    l=bpy.data.lights.new("a",'AREA'); l.energy=power; l.size=size; l.color=colr; o=bpy.data.objects.new("a",l); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
area((-2.2,-3.6,3),1.8,190,(1,.94,.86)); area((3,-1.2,1.4),1.4,120,(.45,.65,1)); area((-1.8,2.4,.4),2.2,260,(1,.45,.2)); area((1.4,2.4,-1.6),2,170,(.3,.55,1)); area((0,-4,-2.4),2.5,45,(.7,.8,1))
wd=bpy.data.worlds.new("w"); S.world=wd; wd.use_nodes=True; bg=wd.node_tree.nodes['Background']; bg.inputs[0].default_value=(.10,.16,.30,1); bg.inputs[1].default_value=.35
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); S.collection.objects.link(co); co.location=(.06,-9,.12); co.rotation_euler=(math.pi/2,0,0); cam.lens=80; cam.sensor_fit='VERTICAL'; cam.sensor_height=36; S.camera=co
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use = d.type=='METAL'
S.cycles.device='GPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.transparent_max_bounces=24
S.render.resolution_x=W; S.render.resolution_y=int(W*1.4); S.render.film_transparent=True; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
S.render.filepath=OUT+"-color.png"; bpy.ops.render.render(write_still=True)
def emit(m,build):
    N=m.node_tree.nodes; L=m.node_tree.links; e=N.new('ShaderNodeEmission'); build(N,L,e); return e
def flat(m,rgb):
    e=emit(m,lambda N,L,e: e.inputs[0].__setattr__('default_value',(*rgb,1))); m.node_tree.links.new(e.outputs[0],m.node_tree.nodes['Material Output'].inputs['Surface'])
N=m_koi.node_tree.nodes; L=m_koi.node_tree.links; e=N.new('ShaderNodeEmission'); mm=N.new('ShaderNodeMix'); mm.data_type='RGBA'; mm.inputs['A'].default_value=(0,.30,0,1); mm.inputs['B'].default_value=(1,0,1,1); L.new(ed.outputs['Fac'],mm.inputs['Factor']); L.new(mm.outputs['Result'],e.inputs[0]); L.new(e.outputs[0],N['Material Output'].inputs['Surface'])
N=m_fin.node_tree.nodes; L=m_fin.node_tree.links; e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(0,1,0,1); L.new(e.outputs[0],m2.inputs[2])
flat(m_gold,(1,0,1)); flat(m_eye,(0,0,0)); flat(m_p,(0,.8,0))
S.view_settings.view_transform='Raw'; S.view_settings.look='None'; S.cycles.samples=max(16,SPP//4); S.cycles.use_denoising=False
S.render.filepath=OUT+"-foil.png"; bpy.ops.render.render(write_still=True)
