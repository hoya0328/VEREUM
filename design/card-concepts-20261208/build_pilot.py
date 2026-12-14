# Builds card-pilot.html from frames.html: same shading, frames and layout, new per-question objects.
import json, re
# 이 폴더에서 python build_pilot.py
src = open('frames.html', encoding='utf-8').read()
a = src.index('const OBJECTS = ') + len('const OBJECTS = ')
objs, n = json.JSONDecoder().raw_decode(src[a:])
fs = objs[0]['fs']
helpers = fs[:fs.index('vec3 local(')]
if 'vec2 pick(' not in helpers:
    helpers += 'vec2 pick(vec2 a,float d,float m){return d<a.x?vec2(d,m):a;}\n'
shading = fs[fs.index('vec3 normalAt('):]
lib = '''
float cap3(vec3 p,vec3 a,vec3 b,float r){vec3 w=p-a,e=b-a;return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.))-r;}
float box3(vec3 p,vec3 b,float k){vec3 d=abs(p)-b+k;return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.))-k;}
float disc3(vec3 p,float r,float h,float k){vec2 d=vec2(length(p.xy)-r+k,abs(p.z)-h+k);return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
'''

# 단위가격: 큰 봉지와 작은 봉지, 100g 저울추 같은 동전 하나
unit = lib + '''
vec3 local(vec3 p){p.xz*=rot(.42);p.yz*=rot(-.16);p.xy*=rot(.06);return p;}
float pouch(vec3 p,float w,float h){
  float u=clamp(p.y/h,-1.,1.);
  float thick=w*.42*(1.-.72*smoothstep(-.1,1.,u));
  float body=box3(p,vec3(w*(1.-.05*u),h,thick+.07),.15);
  float seal=box3(p-vec3(0.,h+.09,0.),vec3(w*.97,.12,.05),.04);
  return min(body,seal)*.82;
}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 a=p-vec3(-.30,.14,-.30); a.xy*=rot(.08);
  vec2 r=vec2(pouch(a,.66,.88),2.);
  r=pick(r,disc3(a-vec3(0.,-.05,.34),.33,.07,.05),1.);
  r=pick(r,length(vec2(length(a.xy-vec2(0.,-.05))-.22,a.z-.41))-.028,3.);
  vec3 b=p-vec3(.58,-.56,.42); b.xy*=rot(-.12);
  r=pick(r,pouch(b,.42,.50),1.);
  r=pick(r,disc3(b-vec3(0.,-.04,.23),.19,.05,.035),2.);
  vec3 c=w-vec3(.98,.92,-.2); c.xz*=rot(.8); c.yz*=rot(.4);
  r=pick(r,disc3(c,.24,.06,.045),5.);
  r=pick(r,length(w-vec3(-1.02,-.98,.4))-.11,3.);
  return r;
}
'''

# 다크패턴: 눌러 보라는 큰 버튼 위에 드리운 낚싯바늘
dark = lib + '''
vec3 local(vec3 p){p.xz*=rot(.34);return p;}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(0.,-.62,0.); b.yz*=rot(-1.06);
  vec2 r=vec2(disc3(b,1.02,.22,.16),2.);
  r=pick(r,disc3(b-vec3(0.,0.,.26),.72,.16,.14),1.);
  vec3 h=p-vec3(.06,.52,.10); h.xz*=rot(-.25);
  float shaft=cap3(h,vec3(.34,.92,0.),vec3(.34,-.02,0.),.085);
  vec2 q=h.xy-vec2(0.,-.02);
  float arc=length(vec2(length(q)-.34,h.z))-.085;
  arc=max(arc,q.y);
  float tip=cap3(h,vec3(-.34,-.02,0.),vec3(-.34,.26,0.),.070);
  float barb=cap3(h,vec3(-.34,.28,0.),vec3(-.17,.08,0.),.052);
  r=pick(r,min(min(shaft,arc),min(tip,barb)),3.);
  r=pick(r,length(vec2(length(h.xy-vec2(.34,1.06))-.13,h.z))-.052,3.);
  r=pick(r,length(w-vec3(-.98,.66,.1))-.15,5.);
  r=pick(r,length(w-vec3(1.04,-1.12,.5))-.10,3.);
  return r;
}
'''

# 네트워크 효과: 가운데 큰 점과 이어진 작은 점들
net = lib + '''
vec3 local(vec3 p){p.xz*=rot(.46);p.yz*=rot(-.20);return p;}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 n1=vec3(-.86,.78,.10),n2=vec3(.92,.66,-.35),n3=vec3(-.90,-.66,-.25),n4=vec3(.70,-.88,.40),n5=vec3(.06,1.20,-.55);
  vec2 r=vec2(length(p)-.54,1.);
  float rods=cap3(p,vec3(0.),n1,.075);
  rods=min(rods,cap3(p,vec3(0.),n2,.075));rods=min(rods,cap3(p,vec3(0.),n3,.075));
  rods=min(rods,cap3(p,vec3(0.),n4,.075));rods=min(rods,cap3(p,vec3(0.),n5,.055));
  rods=min(rods,cap3(p,n1,n5,.04));rods=min(rods,cap3(p,n2,n5,.04));
  r=pick(r,rods,3.);
  r=pick(r,length(p-n1)-.29,2.);r=pick(r,length(p-n2)-.24,2.);
  r=pick(r,length(p-n3)-.23,2.);r=pick(r,length(p-n4)-.31,2.);r=pick(r,length(p-n5)-.16,1.);
  r=pick(r,length(w-vec3(1.12,-.10,.3))-.09,5.);
  return r;
}
'''


extra = lib + '''
float cone3(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 w=p-a,e=b-a;float t=clamp(dot(w,e)/dot(e,e),0.,1.);return (length(w-e*t)-mix(ra,rb,t))*.85;}
'''

# 자동갱신: 카드를 감싸고 도는 두 화살표
renew = extra + '''
vec3 local(vec3 p){p.xz*=rot(.36);p.yz*=rot(-.14);return p;}
float arrow(vec3 p){
  float a=atan(p.y,p.x);
  float arc=length(vec2(length(p.xy)-1.08,p.z))-.13;
  arc=max(arc,max(.35-a,a-2.75));
  vec3 s=vec3(cos(.35)*1.08,sin(.35)*1.08,0.),dir=vec3(sin(.35),-cos(.35),0.);
  return min(arc,cone3(p,s,s+dir*.50,.29,.02));
}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec2 r=vec2(arrow(p),2.);
  r=pick(r,arrow(vec3(-p.x,-p.y,p.z)),3.);
  vec3 c=p; c.xy*=rot(-.12);
  r=pick(r,box3(c,vec3(.56,.40,.09),.08),1.);
  r=pick(r,box3(c-vec3(0.,.17,.09),vec3(.56,.075,.02),.015),2.);
  r=pick(r,box3(c-vec3(-.25,-.14,.09),vec3(.16,.08,.025),.02),3.);
  return r;
}
'''

# 리콜: 상자 위에서 되돌아 나가는 화살표(↩)
recall = extra + '''
vec3 local(vec3 p){p.xz*=rot(.46);p.yz*=rot(-.22);return p;}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(.04,-.76,0.);
  vec2 r=vec2(box3(b,vec3(.68,.48,.52),.12),1.);
  r=pick(r,box3(b,vec3(.15,.495,.535),.03),2.);
  vec3 c=p-vec3(.36,.60,.10);
  float bend=length(vec2(length(c.xy)-.44,c.z))-.14;
  bend=max(bend,-c.x);
  float top=cap3(c,vec3(0.,.44,0.),vec3(-.66,.44,0.),.14);
  float low=cap3(c,vec3(0.,-.44,0.),vec3(-.42,-.44,0.),.14);
  float head=cone3(c,vec3(-.66,.44,0.),vec3(-1.30,.44,0.),.36,.02);
  r=pick(r,min(min(bend,top),min(low,head)),2.);
  r=pick(r,length(w-vec3(1.12,-.02,-.1))-.10,5.);
  r=pick(r,length(w-vec3(-1.10,-.36,.4))-.09,3.);
  return r;
}
'''

# 관세: 상자 위에 내려찍는 도장
tariff = extra + '''
vec3 local(vec3 p){p.xz*=rot(.54);p.yz*=rot(-.26);return p;}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(0.,-.62,0.);
  vec2 r=vec2(box3(b,vec3(.90,.44,.70),.12),2.);
  r=pick(r,box3(b-vec3(0.,.45,0.),vec3(.16,.025,.71),.015),1.);
  vec3 s=p-vec3(.06,.46,.06); s.xy*=rot(-.16);
  r=pick(r,disc3(vec3(s.x,s.z,s.y+.28),.52,.12,.08),3.);
  r=pick(r,cone3(s,vec3(0.,-.16,0.),vec3(0.,.36,0.),.20,.12),1.);
  r=pick(r,length(s-vec3(0.,.56,0.))-.29,1.);
  vec3 c=w-vec3(1.02,.34,.5); c.xz*=rot(.7); c.yz*=rot(.2);
  r=pick(r,disc3(c,.27,.07,.05),5.);
  r=pick(r,length(w-vec3(-1.06,.74,0.))-.11,3.);
  return r;
}
'''

# 기회비용: 고른 쪽은 밝고, 포기한 쪽은 어두운 갈림 표지판
choice = extra + '''
vec3 local(vec3 p){p.xz*=rot(.30);p.yz*=rot(-.10);return p;}
float sign3(vec3 p,float dir){
  p.x*=dir;
  float body=box3(p-vec3(.46,0.,0.),vec3(.52,.27,.10),.07);
  vec2 q=vec2(p.x-.96,abs(p.y));
  float tip=max(max(q.x*.62+q.y*.78-.27*.78,-q.x-.02),abs(p.z)-.10);
  return min(body,tip*.9);
}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec2 r=vec2(cap3(p,vec3(0.,-1.14,0.),vec3(0.,1.02,0.),.105),3.);
  r=pick(r,sign3(p-vec3(-.06,.58,.14),1.),1.);
  r=pick(r,sign3(p-vec3(.06,-.12,.14),-1.),4.);
  r=pick(r,length(p-vec3(0.,1.14,0.))-.17,2.);
  r=pick(r,disc3(vec3(p.x,p.z,p.y+1.20),.50,.11,.08),2.);
  r=pick(r,length(w-vec3(1.10,-.62,.3))-.09,5.);
  return r;
}
'''

# 슈링크플레이션: 한 조각이 떨어져 나간 초콜릿
shrink = extra + '''
vec3 local(vec3 p){p.xy*=rot(.20);p.xz*=rot(.38);p.yz*=rot(-.20);return p;}
vec2 scene(vec3 w){
  vec3 p=local(w)-vec3(-.10,-.06,0.);
  vec2 r=vec2(1e5,1.);
  for(int i=0;i<2;i++)for(int j=0;j<3;j++){
    if(i==1&&j==2)continue;
    vec3 c=p-vec3(-.34+float(i)*.68,-.68+float(j)*.68,0.);
    r=pick(r,box3(c,vec3(.32,.32,.13),.09),2.);
    r=pick(r,box3(c-vec3(0.,0.,.13),vec3(.22,.22,.06),.05),1.);
  }
  vec3 d=p-vec3(.78,1.06,.22); d.xy*=rot(-.42);
  r=pick(r,box3(d,vec3(.32,.32,.13),.09),3.);
  r=pick(r,box3(d-vec3(0.,0.,.13),vec3(.22,.22,.06),.05),1.);
  r=pick(r,length(w-vec3(1.06,.30,.3))-.08,3.);
  r=pick(r,length(w-vec3(.72,.18,.5))-.05,5.);
  return r;
}
'''

# 에스크로: 가운데서 맡아 두는 자물쇠
escrow = extra + '''
vec3 local(vec3 p){p.xz*=rot(.42);p.yz*=rot(-.14);return p;}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(0.,-.42,0.);
  vec2 r=vec2(box3(b,vec3(.86,.70,.34),.26),2.);
  vec3 s=p-vec3(0.,.42,0.);
  float u=max(length(vec2(length(s.xy)-.50,s.z))-.13,-s.y);
  u=min(u,min(cap3(s,vec3(-.50,0.,0.),vec3(-.50,-.30,0.),.13),cap3(s,vec3(.50,0.,0.),vec3(.50,-.30,0.),.13)));
  r=pick(r,u,3.);
  r=pick(r,disc3(b-vec3(0.,.08,.34),.20,.07,.04),1.);
  r=pick(r,box3(b-vec3(0.,-.17,.34),vec3(.075,.20,.07),.04),1.);
  vec3 c=w-vec3(-1.02,.66,.1); c.xz*=rot(-.7); c.yz*=rot(.4);
  r=pick(r,disc3(c,.24,.06,.045),1.);
  r=pick(r,length(w-vec3(1.10,-1.02,.4))-.11,5.);
  return r;
}
'''

# 폰지사기: 아래 한 칸이 빠져나가는 블록 피라미드
ponzi = extra + '''
vec3 local(vec3 p){p.xz*=rot(.44);p.yz*=rot(-.30);return p;}
float cube3(vec3 p){return box3(p,vec3(.28,.28,.28),.08);}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec2 r=vec2(cube3(p-vec3(-.60,-.70,0.)),2.);
  r=pick(r,cube3(p-vec3(0.,-.70,0.)),2.);
  vec3 o=p-vec3(.84,-.86,.55); o.xy*=rot(-.34); o.xz*=rot(.4);
  r=pick(r,cube3(o),5.);
  r=pick(r,cube3(p-vec3(-.30,-.10,0.)),1.);
  vec3 q=p-vec3(.34,-.14,0.); q.xy*=rot(-.09);
  r=pick(r,cube3(q),1.);
  vec3 t=p-vec3(.06,.52,0.); t.xy*=rot(-.16);
  r=pick(r,cube3(t),3.);
  vec3 c=t-vec3(0.,.54,0.); c.xz*=rot(.3);
  r=pick(r,disc3(c,.24,.07,.05),1.);
  r=pick(r,length(w-vec3(-1.10,.70,0.))-.10,3.);
  return r;
}
'''

# 정보비대칭: 물 위로 조금, 아래로 크게 숨은 빙산
iceberg = extra + '''
vec3 local(vec3 p){p.xz*=rot(.55);p.yz*=rot(-.24);return p;}
vec2 scene(vec3 w){
  vec3 p=local(w);
  float ang=atan(p.z,p.x);
  float facet=1.+.09*cos(ang*5.)+.05*cos(ang*3.+1.);
  float rr=length(p.xz)/facet;
  float top=max((rr-max(.62*(1.-(p.y-.14)/.92),0.))*.62,max(.14-p.y,p.y-1.04))-.03;
  float bot=max((rr-max(1.00*(1.-pow(clamp((-p.y-.14)/1.20,0.,1.),1.7)),0.))*.55,max(p.y+.14,-p.y-1.34))-.04;
  vec2 r=vec2(top,1.);
  r=pick(r,bot,2.);
  float wave=1e5;
  for(int i=-2;i<=2;i+=2){
    float x=float(i)*.42;
    wave=min(wave,cap3(p,vec3(x-.19,.0+.0,.80),vec3(x,.10,.80),.05));
    wave=min(wave,cap3(p,vec3(x,.10,.80),vec3(x+.19,.0,.80),.05));
  }
  r=pick(r,wave,3.);
  r=pick(r,length(w-vec3(.98,1.02,0.))-.13,3.);
  r=pick(r,length(w-vec3(-1.08,.64,.3))-.07,5.);
  return r;
}
'''

# 규모의 경제: 맞물린 큰 톱니와 작은 톱니
scale = extra + '''
vec3 local(vec3 p){p.xz*=rot(.40);p.yz*=rot(-.20);return p;}
float gear(vec3 p,float r,float teeth,float h){
  float a=atan(p.y,p.x);
  float rim=r+r*.14*smoothstep(-.35,.35,cos(a*teeth))-r*.07;
  float d2=max(length(p.xy)-rim,r*.36-length(p.xy));
  vec2 d=vec2(d2+.05,abs(p.z)-h+.05);
  return (min(max(d.x,d.y),0.)+length(max(d,0.))-.05)*.7;
}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 a=p-vec3(-.22,-.28,0.);
  vec2 r=vec2(gear(a,.92,10.,.19),2.);
  r=pick(r,length(vec2(length(a.xy)-.52,a.z-.19))-.055,1.);
  vec3 b=p-vec3(.72,.80,.04); b.xy*=rot(.20);
  r=pick(r,gear(b,.46,8.,.16),1.);
  r=pick(r,length(vec2(length(b.xy)-.27,b.z-.16))-.035,3.);
  vec3 c=p-vec3(-.86,.92,-.2); c.xy*=rot(.1);
  r=pick(r,gear(c,.25,7.,.10),3.);
  r=pick(r,length(w-vec3(1.02,-.96,.3))-.11,5.);
  return r;
}
'''
# ---- 생활경제 나머지 18장 ----
more = extra + '''
float seg2(vec2 p,vec2 a,vec2 b,inout float s){vec2 e=b-a,w=p-a;vec2 q=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s*=-1.;return dot(q,q);}
float slab(float d2,float z,float h,float k){vec2 d=vec2(d2+k,abs(z)-h+k);return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
float ring3(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
'''
def view(yaw, pitch):
    return 'vec3 local(vec3 p){p.xz*=rot(%.2f);p.yz*=rot(%.2f);return p;}\n' % (yaw, pitch)

# 054 수수료: 티켓에 따로 붙는 작은 조각
fee = more + view(.32,-.12) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 t=p-vec3(-.14,-.20,0.); t.xy*=rot(.22);
  float body=box3(t,vec3(1.00,.62,.12),.09);
  body=max(body,-(length(t.xy-vec2(.46,.66))-.17));
  body=max(body,-(length(t.xy-vec2(.46,-.66))-.17));
  vec2 r=vec2(body,2.);
  for(int i=-2;i<=2;i++) r=pick(r,length(t-vec3(.46,float(i)*.20,.12))-.045,1.);
  r=pick(r,box3(t-vec3(-.28,.14,.12),vec3(.45,.075,.03),.02),1.);
  r=pick(r,box3(t-vec3(-.40,-.14,.12),vec3(.33,.06,.03),.02),3.);
  vec3 c=p-vec3(.72,.82,.30);
  r=pick(r,disc3(c,.36,.09,.06),1.);
  r=pick(r,min(box3(c-vec3(0.,0.,.10),vec3(.21,.055,.04),.02),box3(c-vec3(0.,0.,.10),vec3(.055,.21,.04),.02)),2.);
  r=pick(r,length(w-vec3(-1.00,.80,.2))-.09,5.);
  return r;
}
'''

# 075 청약철회: 장바구니 가방에 취소 표시
cancel = more + view(.40,-.16) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(-.10,-.32,0.);
  vec3 bb=b; bb.x*=1.+.16*clamp(b.y,-.7,.7);
  vec2 r=vec2(box3(bb,vec3(.78,.76,.34),.14)*.88,2.);
  vec3 h=b-vec3(0.,.74,0.);
  r=pick(r,max(ring3(h,.40,.08),-h.y),3.);
  vec3 c=p-vec3(.62,-.70,.52);
  r=pick(r,disc3(c,.46,.11,.08),1.);
  float x=min(cap3(c,vec3(-.18,-.18,.14),vec3(.18,.18,.14),.075),cap3(c,vec3(-.18,.18,.14),vec3(.18,-.18,.14),.075));
  r=pick(r,x,2.);
  r=pick(r,length(w-vec3(1.00,.80,0.))-.12,3.);
  return r;
}
'''

# 089 인플레이션: 부풀어 오르는 풍선과 매달린 동전
inflation = more + view(.20,-.06) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(-.06,.36,0.);
  vec3 e=b; e.y*=.88;
  vec2 r=vec2((length(e)-.86)*.88,2.);
  r=pick(r,cone3(p,vec3(-.06,-.66,0.),vec3(-.06,-.50,0.),.15,.04),2.);
  float st=min(cap3(p,vec3(-.06,-.68,0.),vec3(.10,-.90,0.),.022),cap3(p,vec3(.10,-.90,0.),vec3(-.02,-1.04,0.),.022));
  r=pick(r,st,3.);
  vec3 c=p-vec3(-.02,-1.22,0.);
  r=pick(r,disc3(c,.27,.075,.05),1.);
  r=pick(r,ring3(c-vec3(0.,0.,.075),.16,.022),3.);
  r=pick(r,length(w-vec3(.98,-.36,0.))-.15,1.);
  r=pick(r,length(w-vec3(-1.08,.92,.2))-.09,3.);
  return r;
}
'''

# 115 배당: 원에서 한 조각을 나눠 줌
dividend = more + view(.30,-.55) + '''
vec2 scene(vec3 w){
  vec3 p=local(w)-vec3(0.,-.10,0.);
  vec2 q=p.xy;
  float cut=max(-q.x,-q.y);
  float main_=max(disc3(p,.98,.22,.07),-cut+.0);
  main_=max(disc3(p,.98,.22,.07),min(q.x,q.y));
  vec2 r=vec2(main_,2.);
  vec3 o=p-vec3(.26,.26,.26);
  float piece=max(disc3(o,.98,.22,.07),max(-o.x,-o.y)+.02);
  r=pick(r,piece,1.);
  r=pick(r,disc3(p-vec3(1.00,-.82,.2),.22,.06,.04),3.);
  r=pick(r,disc3(p-vec3(-1.02,.92,0.),.17,.05,.035),5.);
  return r;
}
'''

# 119 명의도용: 신분증을 가리는 가면
identity = more + view(.34,-.14) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 a=p-vec3(-.12,-.48,-.15); a.xy*=rot(.14);
  vec2 r=vec2(box3(a,vec3(.98,.66,.09),.08),1.);
  r=pick(r,length(a-vec3(-.52,.16,.09))-.18,2.);
  r=pick(r,box3(a-vec3(-.52,-.23,.09),vec3(.24,.14,.06),.06),2.);
  r=pick(r,box3(a-vec3(.30,.20,.09),vec3(.40,.065,.03),.02),3.);
  r=pick(r,box3(a-vec3(.24,-.05,.09),vec3(.34,.055,.03),.02),3.);
  r=pick(r,box3(a-vec3(.33,-.28,.09),vec3(.43,.055,.03),.02),3.);
  vec3 m=p-vec3(.16,.56,.40); m.xy*=rot(-.18); m.z+=.18*m.x*m.x;
  vec2 ax=vec2(abs(m.x),m.y);
  float mk=(length((ax-vec2(.40,.02))*vec2(1.,1.20))-.54)*.85;
  mk=smin(mk,length((ax-vec2(0.,.10))*vec2(1.,1.3))-.30,.10);
  mk=max(mk,-(length((ax-vec2(.39,.0))*vec2(1.,1.9))-.17));
  mk=max(mk,-(length((m.xy-vec2(0.,-.40))*vec2(1.3,1.))-.20));
  r=pick(r,slab(mk,m.z,.12,.09)*.8,2.);
  r=pick(r,length(w-vec3(1.10,-1.08,.3))-.09,5.);
  return r;
}
'''

# 121 예금자보호: 동전 더미를 덮는 우산
protect = more + view(.28,-.24) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 u=p-vec3(0.,.22,0.);
  float dome=max(abs(length(u*vec3(1.,1.45,1.))-1.16)*.69-.035,-u.y+.06);
  float a=atan(u.z,u.x);
  dome=max(dome,-(u.y-.06-.13*abs(sin(a*4.))));
  vec2 r=vec2(dome,2.);
  r=pick(r,cap3(p,vec3(0.,-.32,0.),vec3(0.,1.20,0.),.042),3.);
  r=pick(r,length(p-vec3(0.,1.22,0.))-.09,1.);
  for(int i=0;i<3;i++){
    vec3 c=p-vec3(.02*float(i),-1.16+float(i)*.23,0.);
    r=pick(r,disc3(vec3(c.x,c.z,c.y),.52,.095,.06),1.);
  }
  r=pick(r,disc3(p-vec3(.82,-1.00,.35),.24,.06,.04),3.);
  r=pick(r,length(w-vec3(-1.08,-.60,.3))-.09,5.);
  return r;
}
'''

# 129 매몰비용: 가라앉은 닻
sunk = more + view(.36,-.10) + '''
vec2 scene(vec3 w){
  vec3 p=local(w)-vec3(0.,-.04,0.);
  vec2 r=vec2(cap3(p,vec3(0.,-1.04,0.),vec3(0.,.80,0.),.14),2.);
  r=pick(r,ring3(p-vec3(0.,1.03,0.),.24,.095),3.);
  r=pick(r,cap3(p,vec3(-.52,.50,0.),vec3(.52,.50,0.),.10),3.);
  vec3 c=p-vec3(0.,-.30,0.);
  float arc=max(ring3(c,.84,.135),c.y+.12);
  r=pick(r,arc,2.);
  vec3 q=p; q.x=abs(q.x);
  r=pick(r,cone3(q,vec3(.82,-.46,0.),vec3(.92,.04,0.),.27,.02),2.);
  r=pick(r,length(w-vec3(.90,.90,0.))-.11,1.);
  r=pick(r,length(w-vec3(1.12,1.18,.2))-.06,3.);
  return r;
}
'''

# 131 준거가격: 비교 기준이 되는 이전 가격표와 지금 가격표
reference = more + view(.30,-.12) + '''
float tag(vec3 p,float s){
  p/=s;
  float g=1.;
  float d=seg2(p.xy,vec2(0.,.98),vec2(.62,.44),g);
  d=min(d,seg2(p.xy,vec2(.62,.44),vec2(.62,-.86),g));
  d=min(d,seg2(p.xy,vec2(.62,-.86),vec2(-.62,-.86),g));
  d=min(d,seg2(p.xy,vec2(-.62,-.86),vec2(-.62,.44),g));
  d=min(d,seg2(p.xy,vec2(-.62,.44),vec2(0.,.98),g));
  float d2=max(g*sqrt(d),.14-length(p.xy-vec2(0.,.52)));
  return slab(d2,p.z,.13,.07)*s;
}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 a=p-vec3(-.46,.22,-.34); a.xy*=rot(.34);
  vec2 r=vec2(tag(a,.88),4.);
  r=pick(r,cap3(a,vec3(-.42,-.46,.13),vec3(.42,.02,.13),.055),3.);
  vec3 b=p-vec3(.30,-.24,.20); b.xy*=rot(-.20);
  r=pick(r,tag(b,1.),2.);
  r=pick(r,box3(b-vec3(0.,-.14,.13),vec3(.40,.10,.04),.03),1.);
  r=pick(r,box3(b-vec3(0.,-.45,.13),vec3(.28,.065,.04),.03),3.);
  r=pick(r,length(w-vec3(1.08,.90,0.))-.10,5.);
  return r;
}
'''

# 136 디폴트 효과: 미리 체크된 칸
default_ = more + view(.42,-.18) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(-.08,-.14,0.);
  float box_=box3(b,vec3(.90,.90,.24),.22);
  box_=max(box_,-box3(b-vec3(0.,0.,.30),vec3(.64,.64,.16),.12));
  vec2 r=vec2(box_,1.);
  r=pick(r,box3(b-vec3(0.,0.,.06),vec3(.66,.66,.09),.06),2.);
  float ck=min(cap3(b,vec3(-.40,.02,.34),vec3(-.08,-.32,.34),.15),cap3(b,vec3(-.08,-.32,.34),vec3(.82,.86,.34),.15));
  r=pick(r,ck,3.);
  r=pick(r,length(w-vec3(-1.02,1.00,0.))-.12,5.);
  r=pick(r,length(w-vec3(1.06,-1.08,.4))-.08,1.);
  return r;
}
'''

# 140 동적가격제: 수요에 따라 오르내리는 막대와 화살표
dynamic = more + view(.48,-.22) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec2 r=vec2(box3(p-vec3(-.66,-.82,0.),vec3(.25,.36,.25),.09),1.);
  r=pick(r,box3(p-vec3(0.,-.52,0.),vec3(.25,.66,.25),.09),2.);
  r=pick(r,box3(p-vec3(.66,-.67,0.),vec3(.25,.51,.25),.09),3.);
  float line=min(cap3(p,vec3(-.90,.10,.2),vec3(-.30,.82,.2),.09),cap3(p,vec3(-.30,.82,.2),vec3(.14,.42,.2),.09));
  line=min(line,cap3(p,vec3(.14,.42,.2),vec3(.62,.92,.2),.09));
  r=pick(r,line,2.);
  r=pick(r,cone3(p,vec3(.60,.90,.2),vec3(.98,1.30,.2),.25,.02),2.);
  r=pick(r,disc3(p-vec3(-.96,1.00,-.1),.20,.06,.04),5.);
  return r;
}
'''

# 141 전환비용: 떠나지 못하게 붙잡는 자석
magnet = more + view(.34,-.16) + '''
vec2 scene(vec3 w){
  vec3 p=local(w); p.xy*=rot(.42);
  vec3 c=p-vec3(0.,.10,0.);
  float u=max(ring3(c,.62,.27),-c.y);
  float legs=min(cap3(c,vec3(-.62,0.,0.),vec3(-.62,-.52,0.),.27),cap3(c,vec3(.62,0.,0.),vec3(.62,-.52,0.),.27));
  legs=max(legs,-(c.y+.52));
  vec2 r=vec2(min(u,legs),2.);
  vec3 q=c; q.x=abs(q.x);
  r=pick(r,box3(q-vec3(.62,-.70,0.),vec3(.27,.17,.27),.07),1.);
  r=pick(r,length(p-vec3(-.34,-1.12,.1))-.20,3.);
  r=pick(r,length(p-vec3(.26,-1.30,.3))-.13,3.);
  r=pick(r,length(p-vec3(.66,-1.04,-.1))-.08,5.);
  return r;
}
'''

# 152 해외원화결제: 지구와 결제 카드
dcc = more + view(.20,-.20) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 g=p-vec3(-.14,.22,-.20); g.xy*=rot(.36);
  vec2 r=vec2(length(g)-.86,2.);
  r=pick(r,length(vec2(length(g.xz)-.862,g.y))-.028,1.);
  r=pick(r,length(vec2(length(g.xz)-.745,abs(g.y)-.43))-.022,1.);
  r=pick(r,ring3(g,.862,.028),1.);
  vec3 m=g; m.xz*=rot(1.05);
  r=pick(r,ring3(m,.862,.028),1.);
  vec3 c=p-vec3(.46,-.72,.60); c.xy*=rot(-.22);
  r=pick(r,box3(c,vec3(.70,.45,.075),.07),1.);
  r=pick(r,box3(c-vec3(-.34,.08,.075),vec3(.15,.11,.035),.03),3.);
  r=pick(r,box3(c-vec3(0.,-.20,.075),vec3(.52,.055,.025),.02),2.);
  r=pick(r,length(w-vec3(1.04,.92,0.))-.11,5.);
  return r;
}
'''

# 253 기저효과: 낮게 눌렸던 용수철이 튀어 오름
base_effect = more + view(.20,-.34) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  float y0=-.92,pitch=.34,R=.58;
  float a=atan(p.z,p.x)/6.2831853;
  float t=(p.y-y0)/pitch-a;
  float k=clamp(floor(t+.5),0.,4.);
  float yy=y0+(k+a)*pitch;
  float coil=length(vec2(length(p.xz)-R,p.y-yy))-.095;
  vec2 r=vec2(coil*.7,3.);
  r=pick(r,disc3(vec3(p.x,p.z,p.y+1.14),.86,.11,.07),2.);
  r=pick(r,length(p-vec3(0.,1.00,0.))-.46,2.);
  r=pick(r,disc3(vec3(p.x,p.z,p.y-.55),.66,.07,.05),1.);
  r=pick(r,length(w-vec3(1.10,.62,0.))-.10,5.);
  r=pick(r,length(w-vec3(-1.08,-.30,.3))-.07,1.);
  return r;
}
'''

# 252 스태그플레이션: 느릿한 달팽이와 오르는 화살표
stag = more + view(.24,-.14) + '''
vec2 scene(vec3 w){
  vec3 p=local(w)-vec3(0.,-.16,0.);
  vec3 s=p-vec3(-.22,-.12,0.);
  vec2 r=vec2(disc3(s,.70,.26,.22),2.);
  r=pick(r,ring3(s-vec3(0.,0.,.25),.47,.085),1.);
  r=pick(r,ring3(s-vec3(.04,.02,.27),.23,.075),1.);
  r=pick(r,length(s-vec3(.06,.03,.29))-.085,1.);
  float body=cap3(p,vec3(-.98,-.86,0.),vec3(.68,-.86,0.),.20);
  body=smin(body,cap3(p,vec3(.64,-.82,0.),vec3(.90,-.30,0.),.19),.14);
  r=pick(r,body,3.);
  vec3 q=p-vec3(.92,-.22,0.);
  float st=min(cap3(q,vec3(0.,0.,.08),vec3(.18,.36,.14),.04),cap3(q,vec3(-.06,0.,-.08),vec3(-.14,.40,-.12),.04));
  r=pick(r,st,3.);
  r=pick(r,min(length(q-vec3(.19,.38,.14))-.10,length(q-vec3(-.15,.42,-.12))-.10),1.);
  float ar=cap3(p,vec3(.62,.62,-.2),vec3(.62,1.10,-.2),.09);
  r=pick(r,min(ar,cone3(p,vec3(.62,1.08,-.2),vec3(.62,1.50,-.2),.24,.02)),5.);
  return r;
}
'''

# 256 공급충격: 상자에 내리치는 번개
shock = more + view(.36,-.20) + '''
float bolt(vec3 p){
  float g=1.;
  float d=seg2(p.xy,vec2(.14,1.02),vec2(-.50,-.04),g);
  d=min(d,seg2(p.xy,vec2(-.50,-.04),vec2(-.06,-.04),g));
  d=min(d,seg2(p.xy,vec2(-.06,-.04),vec2(-.24,-.96),g));
  d=min(d,seg2(p.xy,vec2(-.24,-.96),vec2(.54,.22),g));
  d=min(d,seg2(p.xy,vec2(.54,.22),vec2(.08,.22),g));
  d=min(d,seg2(p.xy,vec2(.08,.22),vec2(.54,1.02),g));
  d=min(d,seg2(p.xy,vec2(.54,1.02),vec2(.14,1.02),g));
  return slab(g*sqrt(d),p.z,.17,.07);
}
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec3 b=p-vec3(.04,.36,.10);
  vec2 r=vec2(bolt(b),2.);
  vec3 c=p-vec3(-.46,-.98,-.10); c.xy*=rot(.16);
  r=pick(r,box3(c,vec3(.40,.30,.34),.08),3.);
  r=pick(r,box3(c,vec3(.09,.315,.355),.02),1.);
  vec3 d=p-vec3(.52,-1.04,.20); d.xy*=rot(-.34);
  r=pick(r,box3(d,vec3(.26,.22,.24),.06),1.);
  r=pick(r,length(w-vec3(-1.04,.66,0.))-.11,5.);
  r=pick(r,length(w-vec3(1.10,-.10,.3))-.08,3.);
  return r;
}
'''

# 268 외부효과: 내 마당의 나무 그늘이 이웃까지
external = more + view(.30,-.22) + '''
vec2 scene(vec3 w){
  vec3 p=local(w);
  vec2 r=vec2(cap3(p,vec3(-.04,-1.00,0.),vec3(-.04,-.10,0.),.16),3.);
  float leaf=length(p-vec3(-.02,.56,0.))-.62;
  leaf=smin(leaf,length(p-vec3(-.58,.20,.10))-.42,.10);
  leaf=smin(leaf,length(p-vec3(.56,.26,.05))-.45,.10);
  leaf=smin(leaf,length(p-vec3(.20,.98,-.10))-.36,.10);
  r=pick(r,leaf,2.);
  r=pick(r,length(p-vec3(-.30,.62,.58))-.11,5.);
  r=pick(r,length(p-vec3(.46,.34,.48))-.11,5.);
  r=pick(r,length(p-vec3(.08,.10,.54))-.09,5.);
  r=pick(r,disc3(vec3(p.x,p.z,p.y+1.14),1.02,.11,.08),1.);
  r=pick(r,length(w-vec3(1.10,1.06,0.))-.09,1.);
  return r;
}
'''

# 271 무임승차: 버스
freeride = more + view(.62,-.16) + '''
vec2 scene(vec3 w){
  vec3 p=local(w)-vec3(0.,-.10,0.);
  float body=box3(p,vec3(1.04,.66,.48),.26);
  vec2 r=vec2(body,2.);
  for(int i=0;i<3;i++) r=pick(r,box3(p-vec3(-.58+float(i)*.56,.20,.47),vec3(.22,.22,.035),.03),1.);
  r=pick(r,box3(p-vec3(1.03,.14,0.),vec3(.035,.30,.34),.03),1.);
  r=pick(r,box3(p-vec3(0.,-.22,.48),vec3(.96,.045,.02),.015),3.);
  vec3 a=p; a.x=abs(a.x)-.60; a.y+=.66; a.z=abs(a.z)-.44;
  r=pick(r,disc3(a,.27,.13,.09),4.);
  r=pick(r,disc3(a-vec3(0.,0.,.13),.12,.04,.03),3.);
  r=pick(r,length(w-vec3(-.86,.96,0.))-.13,5.);
  r=pick(r,length(w-vec3(-1.12,.62,.2))-.07,3.);
  return r;
}
'''

# 274 도덕적 해이: 보호막을 믿다가 금이 간 방패
hazard = more + view(.34,-.10) + '''
float shield(vec3 p,float s){
  p/=s;
  float g=1.;
  float d=seg2(p.xy,vec2(0.,1.10),vec2(.90,.74),g);
  d=min(d,seg2(p.xy,vec2(.90,.74),vec2(.80,-.14),g));
  d=min(d,seg2(p.xy,vec2(.80,-.14),vec2(.45,-.80),g));
  d=min(d,seg2(p.xy,vec2(.45,-.80),vec2(0.,-1.16),g));
  d=min(d,seg2(p.xy,vec2(0.,-1.16),vec2(-.45,-.80),g));
  d=min(d,seg2(p.xy,vec2(-.45,-.80),vec2(-.80,-.14),g));
  d=min(d,seg2(p.xy,vec2(-.80,-.14),vec2(-.90,.74),g));
  d=min(d,seg2(p.xy,vec2(-.90,.74),vec2(0.,1.10),g));
  return slab(g*sqrt(d),p.z,.17,.10)*s;
}
vec2 scene(vec3 w){
  vec3 p=local(w)-vec3(0.,.02,0.);
  float crack=cap3(p,vec3(.10,1.30,.20),vec3(-.14,.46,.20),.055);
  crack=min(crack,cap3(p,vec3(-.14,.46,.20),vec3(.20,.04,.20),.055));
  crack=min(crack,cap3(p,vec3(.20,.04,.20),vec3(-.08,-.52,.20),.055));
  vec2 r=vec2(max(shield(p,1.),-crack),2.);
  r=pick(r,max(shield(p-vec3(0.,0.,.10),.74),-crack),1.);
  vec3 c=p-vec3(.96,-.80,.3); c.xy*=rot(.7);
  r=pick(r,box3(c,vec3(.13,.17,.09),.03),1.);
  r=pick(r,length(w-vec3(1.10,-1.14,.2))-.07,3.);
  r=pick(r,length(w-vec3(-1.10,.98,0.))-.09,5.);
  return r;
}
'''

COLORS = {
    '058': ('커피색', (0.50,0.22,0.03), (0.98,0.66,0.28)),
    '074': ('파랑', (0.02,0.16,0.95), (0.25,0.55,1.00)),
    '062': ('경고 노랑', (0.82,0.50,0.00), (1.00,0.86,0.18)),
    '100': ('청록', (0.00,0.42,0.48), (0.20,0.88,0.90)),
    '128': ('보라', (0.30,0.04,0.80), (0.64,0.40,1.00)),
    '137': ('자홍', (0.62,0.01,0.36), (1.00,0.28,0.68)),
    '138': ('초콜릿', (0.24,0.075,0.022), (0.60,0.30,0.13)),
    '157': ('초록', (0.00,0.55,0.16), (0.22,0.95,0.42)),
    '240': ('빨강', (0.72,0.015,0.015), (1.00,0.24,0.18)),
    '272': ('얼음색', (0.06,0.38,0.78), (0.55,0.90,1.00)),
    '279': ('남보라', (0.10,0.07,0.90), (0.44,0.46,1.00)),
    '280': ('주황', (0.80,0.20,0.00), (1.00,0.56,0.14)),
    '054': ('산호', (0.85,0.09,0.06), (1.00,0.46,0.34)),
    '075': ('하늘', (0.02,0.34,0.85), (0.36,0.76,1.00)),
    '089': ('다홍', (0.85,0.04,0.02), (1.00,0.36,0.22)),
    '115': ('민트', (0.00,0.50,0.30), (0.26,0.96,0.66)),
    '119': ('청보라', (0.14,0.10,0.46), (0.48,0.42,0.86)),
    '121': ('파랑', (0.02,0.20,0.90), (0.28,0.60,1.00)),
    '129': ('심해', (0.00,0.18,0.34), (0.12,0.56,0.70)),
    '131': ('분홍', (0.80,0.06,0.24), (1.00,0.42,0.56)),
    '136': ('연두', (0.20,0.55,0.00), (0.66,0.96,0.18)),
    '140': ('청록', (0.00,0.40,0.55), (0.16,0.86,0.96)),
    '141': ('자석 빨강', (0.70,0.01,0.02), (1.00,0.22,0.20)),
    '152': ('바다', (0.00,0.24,0.66), (0.14,0.72,0.92)),
    '253': ('라임', (0.42,0.52,0.00), (0.90,0.96,0.20)),
    '252': ('이끼', (0.20,0.26,0.02), (0.62,0.70,0.22)),
    '256': ('번개 노랑', (0.90,0.42,0.00), (1.00,0.82,0.14)),
    '268': ('잎 초록', (0.02,0.40,0.04), (0.36,0.86,0.24)),
    '271': ('버스 주황', (0.86,0.26,0.00), (1.00,0.66,0.12)),
    '274': ('강철', (0.10,0.20,0.40), (0.46,0.62,0.86)),
}
def tint(code, title):
    _, base, light = COLORS[title[3:6]]
    line = 'vec3 hue(vec3 c){return vec3(c.r)+(c.g-c.r)*vec3(%.3f,%.3f,%.3f)+(c.b-c.g)*vec3(%.3f,%.3f,%.3f);}' % (light + base)
    code, n = re.subn(r'vec3 hue\(vec3 c\)\{[^}]*\}', line, code)
    assert n == 1, title
    return code

specs = [
    (0,'No.058 단위가격','크고 작은 커피 봉지',unit),
    (0,'No.074 자동갱신','카드를 감싸고 도는 화살표',renew),
    (0,'No.062 리콜','상자를 되돌리는 화살표',recall),
    (0,'No.100 관세','상자 위의 도장',tariff),
    (1,'No.128 기회비용','갈림 표지판',choice),
    (1,'No.137 다크패턴','버튼 위에 드리운 낚싯바늘',dark),
    (1,'No.138 슈링크플레이션','한 조각이 떨어진 초콜릿',shrink),
    (1,'No.157 에스크로','자물쇠',escrow),
    (2,'No.240 폰지사기','한 칸이 빠진 블록 피라미드',ponzi),
    (2,'No.272 정보비대칭','빙산',iceberg),
    (2,'No.279 네트워크 효과','서로 이어진 점들',net),
    (2,'No.280 규모의 경제','맞물린 톱니바퀴',scale),
    (0,'No.054 수수료','티켓에 따로 붙은 조각',fee),
    (0,'No.075 청약철회','취소 표시가 붙은 쇼핑백',cancel),
    (0,'No.089 인플레이션','부푼 풍선에 매달린 동전',inflation),
    (0,'No.115 배당','한 조각을 떼어 낸 원',dividend),
    (0,'No.119 명의도용','신분증을 가리는 가면',identity),
    (0,'No.121 예금자보호','동전을 덮은 우산',protect),
    (1,'No.129 매몰비용','닻',sunk),
    (1,'No.131 준거가격','이전 가격표와 지금 가격표',reference),
    (1,'No.136 디폴트 효과','미리 체크된 칸',default_),
    (1,'No.140 동적가격제','오르내리는 막대와 화살표',dynamic),
    (1,'No.141 전환비용','자석',magnet),
    (1,'No.152 해외원화결제','지구와 결제 카드',dcc),
    (2,'No.253 기저효과','튀어 오르는 용수철',base_effect),
    (2,'No.252 스태그플레이션','달팽이와 오르는 화살표',stag),
    (2,'No.256 공급충격','상자에 내리치는 번개',shock),
    (2,'No.268 외부효과','열매 달린 나무',external),
    (2,'No.271 무임승차','버스',freeride),
    (2,'No.274 도덕적 해이','금이 간 방패',hazard),
]
cards = [{'name':'생활경제','tier':t,'title':title,'alt':alt,'fs':tint(helpers+body+shading,title)} for t,title,alt,body in specs]
out = src[:a] + json.dumps(cards, ensure_ascii=False) + src[a + n:]
out = out.replace('<title>VEREUM 분야 색 + 난도 테두리</title>', '<title>VEREUM 문항별 카드 시안</title>')
out = out.replace('main{grid-template-columns:repeat(4,1fr);gap:18px;max-width:1080px}',
                  'main{grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;max-width:1200px}figcaption{margin-top:10px;text-align:center;font-size:13px;color:#c9cbd3}')
i = out.index('  const targets = OBJECTS.map(() => []);')
j = out.index('  for (const [index, object] of OBJECTS.entries()) {', i)
out = out[:i] + '''  OBJECTS.splice(0, Number(new URLSearchParams(location.search).get('from') || 0));
  const targets = OBJECTS.map((object, index) => {
    const figure = document.querySelector('main').appendChild(document.createElement('figure'));
    figure.innerHTML = `<div class="card"><canvas width="${W}" height="${H}" role="img" aria-label="${object.alt}"></canvas>${frame(object.tier, `g${index}`)}<div class="top">VEREUM</div><div class="bottom">${object.name} ${TIERS[object.tier][0]}</div></div><figcaption>${object.title}</figcaption>`;
    return [figure.querySelector('canvas').getContext('2d')];
  });
''' + out[j:]
open('card-pilot.html', 'w', encoding='utf-8', newline='\n').write(out)
print('built', len(out))
