// 카드 그림 부품. 각 항목은 vec2 obj(vec3 p)의 몸통이에요. 재질: 1 진주, 2 카드 색, 3 은, 4 어두움, 5 빛.
export const LIB = `
float cap3(vec3 p,vec3 a,vec3 b,float r){vec3 w=p-a,e=b-a;return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.))-r;}
float box3(vec3 p,vec3 b,float k){vec3 d=abs(p)-b+k;return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.))-k;}
float disc3(vec3 p,float r,float h,float k){vec2 d=vec2(length(p.xy)-r+k,abs(p.z)-h+k);return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
float cone3(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 w=p-a,e=b-a;float t=clamp(dot(w,e)/dot(e,e),0.,1.);return (length(w-e*t)-mix(ra,rb,t))*.85;}
float ring3(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
float cyl(vec3 p,float r,float h,float k){return disc3(vec3(p.x,p.z,p.y),r,h,k);}
float slab(float d2,float z,float h,float k){vec2 d=vec2(d2+k,abs(z)-h+k);return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
float tri2(vec2 p,vec2 a,vec2 b,vec2 c){vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;
 vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
 float s=sign(e0.x*e2.y-e0.y*e2.x);
 vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
 return -sqrt(d.x)*sign(d.y);}
float prism(vec3 p,vec2 a,vec2 b,vec2 c,float h){return slab(tri2(p.xy,a,b,c),p.z,h,.05);}
`;
const bars = (hs, mats) =>
  `vec2 r=vec2(box3(p-vec3(0.,-1.02,0.),vec3(1.05,.07,.36),.04),3.);` +
  hs
    .map(
      (h, i) =>
        `r=pick(r,box3(p-vec3(${(-0.66 + i * 0.66).toFixed(2)},${(-0.95 + h).toFixed(2)},0.),vec3(.24,${h.toFixed(2)},.24),.08),${mats[i]}.);`,
    )
    .join('') +
  'return r;';
const arrow = (s, m) =>
  `p.y*=${s}.;vec2 r=vec2(box3(p-vec3(0.,-.38,0.),vec3(.30,.66,.20),.1),${m}.);return pick(r,prism(p,vec2(-.82,.18),vec2(.82,.18),vec2(0.,1.12),.20),${m}.);`;
const coin = 'vec2 r=vec2(disc3(p,.98,.17,.09),2.);r=pick(r,ring3(p-vec3(0.,0.,.17),.70,.06),1.);';
const bigCoin = coin.replace('.98', '1.06');
const sheet = 'vec2 r=vec2(box3(p,vec3(.78,1.08,.09),.08),1.);';
const lines = (n, y, z = '.09') =>
  Array.from(
    { length: n },
    (_, i) =>
      `r=pick(r,box3(p-vec3(${i === n - 1 ? '-.14' : '0.'},${(y - i * 0.32).toFixed(2)},${z}),vec3(${i === n - 1 ? '.34' : '.50'},.065,.035),.02),3.);`,
  ).join('');
const f = (v) => v.toFixed(2);
const person = (x, y, s, m) =>
  `r=pick(r,length(p-vec3(${f(x)},${f(y + 0.62 * s)},0.))-${f(0.36 * s)},${m}.);r=pick(r,max(cap3(p,vec3(${f(x)},${f(y - 0.55 * s)},0.),vec3(${f(x)},${f(y - 0.05 * s)},0.),${f(0.52 * s)}),${f(y - 0.72 * s)}-p.y),${m}.);`;

export const OBJ = {
  coin: coin + 'return pick(r,box3(p-vec3(0.,0.,.19),vec3(.10,.40,.05),.03),1.);',
  coins:
    'vec2 r=vec2(1e5,1.);for(int i=0;i<5;i++){vec3 c=p-vec3(-.30+.03*mod(float(i),2.),-.90+float(i)*.29,0.);r=pick(r,cyl(c,.66,.12,.07),mod(float(i),2.)<.5?2.:1.);}return pick(r,disc3(p-vec3(.66,-.60,.30),.46,.11,.07),3.);',
  bill: 'p.xy*=rot(.28);vec2 r=vec2(box3(p,vec3(1.18,.68,.09),.08),2.);r=pick(r,disc3(p-vec3(0.,0.,.09),.34,.05,.03),1.);r=pick(r,disc3(p-vec3(-.78,0.,.09),.13,.04,.02),3.);return pick(r,disc3(p-vec3(.78,0.,.09),.13,.04,.02),3.);',
  bills:
    'p.xy*=rot(.2);vec2 r=vec2(box3(p-vec3(-.12,.22,-.3),vec3(1.0,.58,.07),.06),3.);r=pick(r,box3(p,vec3(1.0,.58,.07),.06),1.);r=pick(r,box3(p-vec3(.12,-.22,.3),vec3(1.0,.58,.07),.06),2.);return pick(r,box3(p-vec3(.12,-.22,.34),vec3(.20,.62,.07),.05),1.);',
  wallet:
    'vec2 r=vec2(box3(p-vec3(0.,-.14,0.),vec3(1.08,.76,.32),.24),2.);r=pick(r,box3(p-vec3(.10,.66,-.05),vec3(.76,.30,.05),.04),1.);r=pick(r,box3(p-vec3(.72,-.14,.30),vec3(.46,.28,.12),.11),3.);return pick(r,disc3(p-vec3(.56,-.14,.43),.09,.04,.02),1.);',
  piggy:
    'vec2 r=vec2((length(p*vec3(.86,1.,1.))-.82),2.);r=pick(r,disc3(p-vec3(.0,-.05,.82),.34,.20,.12),1.);r=pick(r,length(p-vec3(-.12,-.05,1.02))-.07,4.);r=pick(r,length(p-vec3(.12,-.05,1.02))-.07,4.);vec3 e=p;e.x=abs(e.x);r=pick(r,prism(e-vec3(0.,0.,.25),vec2(.34,.62),vec2(.74,.48),vec2(.68,1.08),.09),2.);r=pick(r,length(e-vec3(.40,.28,.72))-.08,4.);r=pick(r,cap3(e,vec3(.46,-.62,.24),vec3(.52,-1.02,.24),.17),2.);return pick(r,disc3(p-vec3(.2,1.20,0.),.30,.07,.04),1.);',
  card: 'p.xy*=rot(.22);vec2 r=vec2(box3(p,vec3(1.18,.76,.10),.09),2.);r=pick(r,box3(p-vec3(-.62,.14,.10),vec3(.22,.17,.04),.03),3.);r=pick(r,box3(p-vec3(0.,-.36,.10),vec3(.88,.07,.035),.02),1.);return pick(r,disc3(p-vec3(.78,.32,.10),.17,.04,.02),1.);',
  cards:
    'vec3 a=p-vec3(-.26,.22,-.26);a.xy*=rot(.42);vec2 r=vec2(box3(a,vec3(.92,.60,.08),.07),1.);vec3 b=p-vec3(.22,-.20,.18);b.xy*=rot(-.10);r=pick(r,box3(b,vec3(.92,.60,.09),.08),2.);r=pick(r,box3(b-vec3(-.48,.10,.09),vec3(.18,.14,.04),.03),3.);return pick(r,box3(b-vec3(0.,-.30,.09),vec3(.66,.06,.035),.02),1.);',
  receipt:
    'vec2 r=vec2(box3(p-vec3(0.,.06,0.),vec3(.68,1.06,.07),.04),1.);for(int i=0;i<5;i++)r=pick(r,prism(p,vec2(-.68+float(i)*.272,-.98),vec2(-.408+float(i)*.272,-.98),vec2(-.544+float(i)*.272,-1.22),.07),1.);' +
    lines(3, 0.62, '.07') +
    'return pick(r,box3(p-vec3(.14,-.56,.08),vec3(.36,.12,.04),.03),2.);',
  doc:
    sheet +
    'r=pick(r,box3(p-vec3(-.22,.72,.09),vec3(.32,.11,.04),.03),2.);' +
    lines(4, 0.3) +
    'return pick(r,disc3(p-vec3(.38,-.72,.09),.19,.05,.03),2.);',
  docs: 'vec3 a=p-vec3(-.22,.16,-.3);a.xy*=rot(.14);vec2 r=vec2(box3(a,vec3(.72,.98,.07),.06),3.);r=pick(r,box3(p-vec3(.10,-.08,0.),vec3(.74,1.0,.09),.08),1.);r=pick(r,box3(p-vec3(.10,.48,.09),vec3(.48,.09,.04),.03),2.);r=pick(r,box3(p-vec3(.10,.10,.09),vec3(.48,.06,.035),.02),3.);return pick(r,box3(p-vec3(-.02,-.24,.09),vec3(.36,.06,.035),.02),3.);',
  clipboard:
    'vec2 r=vec2(box3(p-vec3(0.,-.08,-.05),vec3(.90,1.10,.10),.10),2.);r=pick(r,box3(p-vec3(0.,-.12,.07),vec3(.72,.92,.05),.04),1.);r=pick(r,box3(p-vec3(0.,.98,.08),vec3(.34,.17,.11),.09),3.);for(int i=0;i<3;i++){vec3 c=p-vec3(0.,.44-float(i)*.46,.13);r=pick(r,disc3(c-vec3(-.42,0.,0.),.11,.04,.02),2.);r=pick(r,box3(c-vec3(.14,0.,0.),vec3(.34,.06,.035),.02),3.);}return r;',
  book: 'vec2 r=vec2(box3(p-vec3(-.02,0.,0.),vec3(.82,1.06,.32),.08),2.);r=pick(r,box3(p-vec3(.14,0.,0.),vec3(.72,.96,.34),.02),1.);r=pick(r,box3(p-vec3(-.60,0.,.04),vec3(.20,1.07,.33),.06),2.);r=pick(r,box3(p-vec3(.14,.36,.34),vec3(.42,.20,.04),.03),3.);return pick(r,box3(p-vec3(.46,-1.04,.12),vec3(.09,.28,.03),.02),5.);',
  openbook:
    'vec3 q=p;q.x=abs(q.x);q.xy*=rot(-.14);vec2 r=vec2(box3(q-vec3(.66,-.10,-.04),vec3(.68,.80,.10),.07),2.);r=pick(r,box3(q-vec3(.62,-.04,.08),vec3(.62,.74,.07),.05),1.);for(int i=0;i<4;i++)r=pick(r,box3(q-vec3(.66,.40-float(i)*.28,.16),vec3(.42,.045,.025),.02),3.);return r;',
  stamp:
    'p.y+=.1;vec2 r=vec2(box3(p-vec3(0.,-.78,0.),vec3(.86,.20,.60),.09),2.);r=pick(r,box3(p-vec3(0.,-1.02,0.),vec3(.78,.07,.52),.03),4.);r=pick(r,cone3(p,vec3(0.,-.58,0.),vec3(0.,.34,0.),.42,.19),1.);return pick(r,length(p-vec3(0.,.70,0.))-.46,2.);',
  seal:
    coin +
    'for(int i=0;i<12;i++){float a=float(i)*.5236;r=pick(r,length(p-vec3(cos(a)*.98,sin(a)*.98,0.))-.15,2.);}r=pick(r,cap3(p,vec3(-.34,-.02,.22),vec3(-.08,-.28,.22),.09),1.);return pick(r,cap3(p,vec3(-.08,-.28,.22),vec3(.38,.26,.22),.09),1.);',
  pen: 'p.xy*=rot(-.7);vec2 r=vec2(cyl(p-vec3(0.,.16,0.),.24,.86,.08),2.);r=pick(r,cyl(p-vec3(0.,1.06,0.),.26,.14,.08),3.);r=pick(r,cone3(p,vec3(0.,-.68,0.),vec3(0.,-1.18,0.),.22,.02),1.);return pick(r,box3(p-vec3(.27,.66,0.),vec3(.05,.44,.07),.03),3.);',
  calendar:
    'vec2 r=vec2(box3(p-vec3(0.,-.10,0.),vec3(1.02,.92,.20),.14),1.);r=pick(r,box3(p-vec3(0.,.66,0.),vec3(1.02,.24,.23),.10),2.);vec3 c=p;c.x=abs(c.x);r=pick(r,cap3(c,vec3(.52,.72,.18),vec3(.52,1.08,.18),.09),3.);for(int i=0;i<3;i++)for(int j=0;j<2;j++)r=pick(r,box3(p-vec3(-.54+float(i)*.54,.06-float(j)*.54,.20),vec3(.17,.16,.06),.05),(i==2&&j==1)?2.:3.);return r;',
  clock:
    'vec2 r=vec2(disc3(p,1.06,.24,.12),2.);r=pick(r,disc3(p-vec3(0.,0.,.16),.84,.12,.05),1.);r=pick(r,cap3(p,vec3(0.,0.,.32),vec3(0.,.58,.32),.07),4.);r=pick(r,cap3(p,vec3(0.,0.,.32),vec3(.40,-.18,.32),.085),4.);return pick(r,length(p-vec3(0.,0.,.34))-.12,3.);',
  stopwatch:
    'p.y+=.12;vec2 r=vec2(disc3(p,.96,.24,.12),3.);r=pick(r,disc3(p-vec3(0.,0.,.17),.76,.12,.05),1.);r=pick(r,box3(p-vec3(0.,1.10,0.),vec3(.22,.14,.16),.06),2.);vec3 c=p;c.x=abs(c.x);r=pick(r,cap3(c,vec3(.58,.80,0.),vec3(.76,1.0,0.),.11),2.);r=pick(r,cap3(p,vec3(0.,0.,.34),vec3(.40,.46,.34),.075),2.);return pick(r,length(p-vec3(0.,0.,.36))-.12,4.);',
  hourglass:
    'vec3 q=p;q.y=abs(q.y);vec2 r=vec2(cyl(q-vec3(0.,1.08,0.),.76,.12,.07),2.);r=pick(r,cone3(q,vec3(0.,.06,0.),vec3(0.,.90,0.),.10,.56),1.);r=pick(r,cone3(p,vec3(0.,-.92,0.),vec3(0.,-.46,0.),.52,.04),5.);vec3 s=q;s.x=abs(s.x);return pick(r,cap3(s,vec3(.64,0.,0.),vec3(.64,1.02,0.),.075),3.);',
  house:
    'vec2 r=vec2(box3(p-vec3(0.,-.46,0.),vec3(.82,.60,.54),.08),1.);r=pick(r,prism(p,vec2(-1.14,.06),vec2(1.14,.06),vec2(0.,1.08),.66),2.);r=pick(r,box3(p-vec3(0.,-.70,.54),vec3(.20,.36,.05),.04),2.);r=pick(r,box3(p-vec3(-.48,-.38,.54),vec3(.18,.18,.05),.04),3.);r=pick(r,box3(p-vec3(.48,-.38,.54),vec3(.18,.18,.05),.04),3.);return pick(r,box3(p-vec3(.56,.70,-.1),vec3(.14,.34,.14),.05),3.);',
  apartment:
    'vec2 r=vec2(box3(p-vec3(-.24,.02,0.),vec3(.58,1.10,.44),.09),1.);r=pick(r,box3(p-vec3(.66,-.36,.12),vec3(.40,.72,.36),.08),2.);for(int i=0;i<2;i++)for(int j=0;j<4;j++)r=pick(r,box3(p-vec3(-.50+float(i)*.50,.78-float(j)*.44,.45),vec3(.14,.13,.04),.03),2.);for(int j=0;j<3;j++)r=pick(r,box3(p-vec3(.66,.02-float(j)*.40,.49),vec3(.22,.10,.04),.03),3.);return r;',
  bank: 'vec2 r=vec2(box3(p-vec3(0.,-.98,0.),vec3(1.12,.12,.56),.05),2.);r=pick(r,box3(p-vec3(0.,.42,0.),vec3(1.0,.12,.50),.05),2.);r=pick(r,prism(p,vec2(-1.10,.52),vec2(1.10,.52),vec2(0.,1.16),.50),2.);for(int i=0;i<4;i++)r=pick(r,cyl(p-vec3(-.72+float(i)*.48,-.28,.20),.13,.60,.05),1.);return pick(r,disc3(p-vec3(0.,.74,.52),.15,.05,.03),3.);',
  factory:
    'vec2 r=vec2(box3(p-vec3(.06,-.66,0.),vec3(1.06,.40,.50),.06),1.);for(int i=0;i<3;i++)r=pick(r,prism(p,vec2(-.30+float(i)*.48,-.28),vec2(.18+float(i)*.48,-.28),vec2(.18+float(i)*.48,.14),.50),2.);r=pick(r,cone3(p,vec3(-.66,-.4,0.),vec3(-.66,.66,0.),.24,.17),2.);r=pick(r,length(p-vec3(-.56,.94,0.))-.20,3.);r=pick(r,length(p-vec3(-.28,1.14,0.))-.26,3.);for(int i=0;i<4;i++)r=pick(r,box3(p-vec3(-.64+float(i)*.46,-.66,.50),vec3(.13,.14,.04),.03),3.);return r;',
  store:
    'vec2 r=vec2(box3(p-vec3(0.,-.44,0.),vec3(.98,.66,.46),.07),1.);for(int i=0;i<5;i++){vec3 c=p-vec3(-.80+float(i)*.40,.38,.34);r=pick(r,box3(c,vec3(.20,.20,.34),.03),mod(float(i),2.)<.5?2.:3.);r=pick(r,disc3(c-vec3(0.,-.20,.30),.20,.05,.03),mod(float(i),2.)<.5?2.:3.);}r=pick(r,box3(p-vec3(-.36,-.66,.46),vec3(.26,.42,.05),.04),2.);return pick(r,box3(p-vec3(.40,-.50,.46),vec3(.34,.24,.05),.04),3.);',
  bag: 'vec3 b=p-vec3(0.,-.20,0.);vec3 bb=b;bb.x*=1.+.16*clamp(b.y,-.7,.7);vec2 r=vec2(box3(bb,vec3(.86,.84,.36),.14)*.88,2.);vec3 h=b-vec3(0.,.82,0.);r=pick(r,max(ring3(h,.42,.085),-h.y),3.);return pick(r,disc3(b-vec3(0.,.08,.36),.28,.06,.04),1.);',
  cart: 'vec2 r=vec2(box3(p-vec3(.10,.08,0.),vec3(.82,.50,.42),.12),2.);r=pick(r,cap3(p,vec3(-.72,.52,0.),vec3(-1.12,.86,0.),.09),3.);r=pick(r,cap3(p,vec3(-.60,-.36,0.),vec3(.80,-.58,0.),.08),3.);vec3 w=p;w.x=abs(w.x-.10);r=pick(r,disc3(w-vec3(.54,-.90,.2),.22,.11,.08),4.);r=pick(r,box3(p-vec3(-.18,.76,0.),vec3(.30,.30,.26),.06),1.);return pick(r,length(p-vec3(.46,.72,.1))-.28,3.);',
  basket:
    'vec2 r=vec2(cyl(p-vec3(0.,-.52,0.),.84,.42,.16),2.);r=pick(r,ring3(vec3(p.x,p.z,p.y+.10),.86,.09),3.);r=pick(r,max(ring3(p-vec3(0.,-.10,0.),.84,.07),-p.y),3.);vec3 e=p-vec3(-.34,.10,.1);e.y*=.78;r=pick(r,length(e)-.34,1.);vec3 g=p-vec3(.34,.02,.24);g.y*=.78;return pick(r,length(g)-.30,1.);',
  eggs: 'vec2 r=vec2(1e5,1.);for(int i=0;i<3;i++){vec3 c=p-vec3(-.74+float(i)*.74,-.62,0.);r=pick(r,cyl(c,.33,.26,.12),2.);vec3 e=c-vec3(0.,.42,0.);e.y*=.76;r=pick(r,length(e)-.27,1.);}return pick(r,box3(p-vec3(0.,-.96,0.),vec3(1.16,.08,.44),.04),3.);',
  box: 'vec2 r=vec2(box3(p-vec3(0.,-.10,0.),vec3(.86,.80,.66),.11),2.);r=pick(r,box3(p-vec3(0.,.70,0.),vec3(.18,.03,.67),.015),1.);r=pick(r,box3(p-vec3(0.,.36,.66),vec3(.18,.34,.03),.015),1.);return pick(r,box3(p-vec3(.38,-.50,.66),vec3(.28,.14,.03),.02),3.);',
  boxes:
    'vec2 r=vec2(box3(p-vec3(-.52,-.66,0.),vec3(.48,.44,.44),.08),2.);r=pick(r,box3(p-vec3(.52,-.66,0.),vec3(.48,.44,.44),.08),1.);r=pick(r,box3(p-vec3(.02,.30,0.),vec3(.48,.44,.44),.08),2.);r=pick(r,box3(p-vec3(.02,.30,.44),vec3(.10,.44,.03),.015),3.);return pick(r,box3(p-vec3(-.52,-.66,.44),vec3(.10,.44,.03),.015),3.);',
  shelf:
    'vec3 s=p;s.x=abs(s.x);vec2 r=vec2(box3(s-vec3(1.02,0.,0.),vec3(.08,1.14,.36),.04),3.);for(int i=0;i<3;i++)r=pick(r,box3(p-vec3(0.,-.90+float(i)*.82,0.),vec3(1.02,.07,.36),.03),2.);return pick(r,box3(p-vec3(-.52,-.55,.04),vec3(.26,.28,.24),.05),1.);',
  truck:
    'vec2 r=vec2(box3(p-vec3(-.30,.06,0.),vec3(.76,.62,.46),.10),2.);r=pick(r,box3(p-vec3(.80,-.16,0.),vec3(.34,.40,.44),.14),1.);r=pick(r,box3(p-vec3(.90,.02,.44),vec3(.18,.14,.03),.02),4.);vec3 a=p-vec3(0.,-.64,0.);a.z=abs(a.z)-.42;r=pick(r,disc3(a-vec3(-.56,0.,0.),.27,.13,.08),4.);r=pick(r,disc3(a-vec3(.66,0.,0.),.27,.13,.08),4.);r=pick(r,disc3(a-vec3(-.56,0.,.13),.11,.04,.02),3.);return pick(r,disc3(a-vec3(.66,0.,.13),.11,.04,.02),3.);',
  ship: 'vec2 r=vec2(max(box3(p-vec3(0.,-.56,0.),vec3(1.18,.36,.42),.16),-(p.y+.56)-.34+max(abs(p.x)-.66,0.)*.9),2.);r=pick(r,box3(p-vec3(-.40,-.04,0.),vec3(.30,.20,.30),.05),1.);r=pick(r,box3(p-vec3(.24,-.04,0.),vec3(.30,.20,.30),.05),3.);r=pick(r,box3(p-vec3(-.08,.36,0.),vec3(.30,.20,.28),.05),2.);r=pick(r,box3(p-vec3(.82,.10,0.),vec3(.18,.36,.24),.05),1.);return pick(r,cap3(p,vec3(-1.0,-1.04,.5),vec3(1.0,-1.04,.5),.07),3.);',
  plane:
    'p.xy*=rot(.5);vec2 r=vec2(cap3(p,vec3(-.90,0.,0.),vec3(.90,0.,0.),.23),1.);r=pick(r,prism(p,vec2(-.20,0.),vec2(.34,0.),vec2(-.42,1.10),.07),2.);r=pick(r,prism(p,vec2(-.20,0.),vec2(.34,0.),vec2(-.42,-1.10),.07),2.);r=pick(r,prism(p,vec2(-.98,0.),vec2(-.62,0.),vec2(-1.12,.56),.06),2.);for(int i=0;i<3;i++)r=pick(r,length(p-vec3(.14+float(i)*.26,.04,.21))-.07,4.);return r;',
  globe:
    'p.xy*=rot(.34);vec2 r=vec2(length(p)-.98,2.);r=pick(r,ring3(p,.984,.03),1.);vec3 m=p;m.xz*=rot(1.05);r=pick(r,ring3(m,.984,.03),1.);m=p;m.xz*=rot(2.1);r=pick(r,ring3(m,.984,.03),1.);r=pick(r,length(vec2(length(p.xz)-.984,p.y))-.03,1.);return pick(r,length(vec2(length(p.xz)-.85,abs(p.y)-.49))-.025,1.);',
  phone:
    'p.xy*=rot(.14);vec2 r=vec2(box3(p,vec3(.64,1.16,.14),.13),2.);r=pick(r,box3(p-vec3(0.,.04,.13),vec3(.52,.96,.04),.03),1.);r=pick(r,box3(p-vec3(0.,.96,.17),vec3(.16,.04,.03),.02),4.);r=pick(r,box3(p-vec3(0.,.40,.17),vec3(.36,.20,.035),.05),2.);return pick(r,box3(p-vec3(0.,-.12,.17),vec3(.36,.11,.035),.04),3.);',
  laptop:
    'p.y+=.1;vec3 s=p-vec3(0.,.22,-.30);vec2 r=vec2(box3(s,vec3(.94,.66,.08),.07),2.);r=pick(r,box3(s-vec3(0.,0.,.08),vec3(.82,.54,.03),.02),1.);r=pick(r,box3(p-vec3(0.,-.56,.20),vec3(1.14,.09,.52),.05),3.);r=pick(r,box3(s-vec3(-.22,.14,.11),vec3(.40,.07,.025),.02),2.);return pick(r,box3(s-vec3(-.06,-.14,.11),vec3(.56,.07,.025),.02),3.);',
  envelope:
    'p.xy*=rot(.14);vec2 r=vec2(box3(p,vec3(1.14,.74,.14),.08),1.);r=pick(r,prism(p-vec3(0.,0.,.14),vec2(-1.10,.70),vec2(1.10,.70),vec2(0.,-.04),.04),2.);return pick(r,disc3(p-vec3(0.,.0,.20),.17,.06,.04),3.);',
  bell: 'vec2 r=vec2(cone3(p,vec3(0.,.42,0.),vec3(0.,-.52,0.),.50,.78),2.);r=pick(r,cyl(p-vec3(0.,-.62,0.),.96,.11,.08),3.);r=pick(r,length(p-vec3(0.,-.86,0.))-.22,1.);return pick(r,ring3(p-vec3(0.,1.06,0.),.17,.07),3.);',
  megaphone:
    'p.xy*=rot(.22);vec2 r=vec2(cone3(p,vec3(-.62,0.,0.),vec3(.66,0.,0.),.20,.70),2.);r=pick(r,disc3(vec3(p.z,p.y,p.x-.72),.76,.09,.06),1.);r=pick(r,cap3(p,vec3(-.86,0.,0.),vec3(-.66,0.,0.),.24),3.);r=pick(r,cap3(p,vec3(-.36,-.20,0.),vec3(-.22,-.88,0.),.13),3.);return pick(r,max(ring3(p-vec3(.82,0.,0.),.44,.06),.90-p.x),5.);',
  magnifier:
    'vec2 r=vec2(ring3(p-vec3(-.20,.26,0.),.70,.17),2.);r=pick(r,disc3(p-vec3(-.20,.26,0.),.62,.07,.04),1.);r=pick(r,cap3(p,vec3(.34,-.30,0.),vec3(.94,-.96,0.),.19),3.);return pick(r,length(p-vec3(-.46,.52,.10))-.09,5.);',
  shield:
    'vec2 r=vec2(min(box3(p-vec3(0.,.34,0.),vec3(.88,.62,.20),.12),prism(p,vec2(-.88,-.10),vec2(.88,-.10),vec2(0.,-1.16),.20)),2.);r=pick(r,min(box3(p-vec3(0.,.34,.10),vec3(.64,.42,.15),.08),prism(p-vec3(0.,0.,.10),vec2(-.64,-.04),vec2(.64,-.04),vec2(0.,-.82),.15)),1.);r=pick(r,cap3(p,vec3(-.30,.12,.34),vec3(-.06,-.16,.34),.09),2.);return pick(r,cap3(p,vec3(-.06,-.16,.34),vec3(.36,.36,.34),.09),2.);',
  lock: 'vec3 b=p-vec3(0.,-.38,0.);vec2 r=vec2(box3(b,vec3(.86,.70,.34),.26),2.);vec3 s=p-vec3(0.,.46,0.);float u=max(length(vec2(length(s.xy)-.50,s.z))-.13,-s.y);u=min(u,min(cap3(s,vec3(-.50,0.,0.),vec3(-.50,-.30,0.),.13),cap3(s,vec3(.50,0.,0.),vec3(.50,-.30,0.),.13)));r=pick(r,u,3.);r=pick(r,disc3(b-vec3(0.,.08,.34),.20,.07,.04),1.);return pick(r,box3(b-vec3(0.,-.17,.34),vec3(.075,.20,.07),.04),1.);',
  key: 'p.xy*=rot(-.62);vec2 r=vec2(ring3(p-vec3(0.,.62,0.),.44,.18),2.);r=pick(r,cap3(p,vec3(0.,.16,0.),vec3(0.,-1.10,0.),.15),2.);r=pick(r,box3(p-vec3(.26,-.98,0.),vec3(.22,.10,.12),.05),3.);return pick(r,box3(p-vec3(.22,-.62,0.),vec3(.18,.10,.12),.05),3.);',
  safe: 'vec2 r=vec2(box3(p-vec3(0.,.04,0.),vec3(1.0,.96,.54),.16),2.);r=pick(r,box3(p-vec3(0.,.04,.54),vec3(.76,.72,.06),.05),1.);r=pick(r,ring3(p-vec3(-.10,.04,.66),.30,.08),3.);r=pick(r,disc3(p-vec3(-.10,.04,.66),.12,.07,.04),4.);r=pick(r,box3(p-vec3(.48,.04,.66),vec3(.06,.28,.05),.04),3.);vec3 g=p;g.x=abs(g.x);return pick(r,box3(g-vec3(.64,-1.02,0.),vec3(.18,.12,.30),.05),4.);',
  umbrella:
    'vec3 u=p-vec3(0.,.14,0.);float dome=max(abs(length(u*vec3(1.,1.45,1.))-1.16)*.69-.035,-u.y+.06);float a=atan(u.z,u.x);dome=max(dome,-(u.y-.06-.13*abs(sin(a*4.))));vec2 r=vec2(dome,2.);r=pick(r,cap3(p,vec3(0.,-.90,0.),vec3(0.,1.02,0.),.055),3.);r=pick(r,max(ring3(p-vec3(-.22,-.90,0.),.22,.07),p.y+.90),3.);return pick(r,length(p-vec3(0.,1.12,0.))-.10,1.);',
  gift: 'vec2 r=vec2(box3(p-vec3(0.,-.42,0.),vec3(.82,.62,.60),.09),2.);r=pick(r,box3(p-vec3(0.,.30,0.),vec3(.92,.18,.68),.07),2.);r=pick(r,box3(p-vec3(0.,-.18,0.),vec3(.14,.90,.69),.02),1.);vec3 b=p-vec3(0.,.72,0.);b.x=abs(b.x);return pick(r,ring3(b-vec3(.30,0.,.2),.25,.09),1.);',
  ticket:
    'p.xy*=rot(.24);float body=box3(p,vec3(1.14,.68,.12),.09);body=max(body,-(length(p.xy-vec2(.50,.72))-.18));body=max(body,-(length(p.xy-vec2(.50,-.72))-.18));vec2 r=vec2(body,2.);for(int i=-2;i<=2;i++)r=pick(r,length(p-vec3(.50,float(i)*.22,.12))-.05,1.);r=pick(r,box3(p-vec3(-.34,.18,.12),vec3(.50,.08,.03),.02),1.);return pick(r,box3(p-vec3(-.46,-.16,.12),vec3(.36,.065,.03),.02),3.);',
  tag: 'p.xy*=rot(-.62);float t=min(box3(p-vec3(0.,-.26,0.),vec3(.66,.76,.15),.08),prism(p,vec2(-.66,.44),vec2(.66,.44),vec2(0.,1.14),.15));vec2 r=vec2(max(t,.16-length(p.xy-vec2(0.,.62))),2.);r=pick(r,box3(p-vec3(0.,-.14,.15),vec3(.42,.11,.04),.03),1.);r=pick(r,box3(p-vec3(0.,-.52,.15),vec3(.30,.07,.04),.03),3.);return pick(r,cap3(p,vec3(0.,.62,.1),vec3(.34,1.22,-.1),.04),3.);',
  tags: 'vec3 a=p-vec3(-.46,.14,-.3);a.xy*=rot(.36);vec2 r=vec2(box3(a,vec3(.48,.76,.11),.09),3.);r=pick(r,disc3(a-vec3(0.,.50,.11),.11,.05,.03),4.);r=pick(r,cap3(a,vec3(-.34,-.42,.14),vec3(.34,.0,.14),.06),4.);vec3 b=p-vec3(.34,-.18,.2);b.xy*=rot(-.22);r=pick(r,box3(b,vec3(.54,.84,.13),.10),2.);r=pick(r,disc3(b-vec3(0.,.56,.13),.12,.05,.03),4.);return pick(r,box3(b-vec3(0.,-.18,.13),vec3(.34,.13,.04),.03),1.);',
  scale:
    'vec2 r=vec2(cap3(p,vec3(0.,-.98,0.),vec3(0.,.80,0.),.10),3.);r=pick(r,cyl(p-vec3(0.,-1.06,0.),.54,.11,.07),2.);vec3 q=p-vec3(0.,.72,0.);q.xy*=rot(.16);r=pick(r,cap3(q,vec3(-.94,0.,0.),vec3(.94,0.,0.),.08),3.);r=pick(r,length(q)-.17,1.);for(int i=-1;i<=1;i+=2){float s=float(i);vec3 c=p-vec3(s*.92,.72-s*.15,0.);r=pick(r,cap3(c,vec3(0.),vec3(-.28,-.74,0.),.03),3.);r=pick(r,cap3(c,vec3(0.),vec3(.28,-.74,0.),.03),3.);r=pick(r,cyl(c-vec3(0.,-.80,0.),.40,.08,.05),2.);}return r;',
  seesaw:
    'p.y+=.1;vec2 r=vec2(prism(p,vec2(-.42,-1.0),vec2(.42,-1.0),vec2(0.,-.36),.30),3.);vec3 q=p-vec3(0.,-.28,0.);q.xy*=rot(-.24);r=pick(r,box3(q,vec3(1.22,.09,.30),.06),2.);r=pick(r,length(q-vec3(-.88,.44,0.))-.36,1.);return pick(r,box3(q-vec3(.92,.30,0.),vec3(.22,.22,.22),.06),3.);',
  barsUp: bars([0.36, 0.62, 0.92], [1, 2, 2]),
  barsDown: bars([0.92, 0.62, 0.36], [2, 1, 1]),
  barsPeak: bars([0.44, 0.94, 0.44], [1, 2, 1]),
  barsFlat: bars([0.6, 0.6, 0.6], [2, 1, 2]),
  barsDip: bars([0.8, 0.26, 0.8], [1, 2, 1]),
  lineUp:
    'vec2 r=vec2(box3(p-vec3(0.,0.,-.20),vec3(1.14,1.0,.08),.07),1.);r=pick(r,cap3(p,vec3(-.84,-.56,0.),vec3(-.30,-.02,0.),.10),2.);r=pick(r,cap3(p,vec3(-.30,-.02,0.),vec3(.10,-.34,0.),.10),2.);r=pick(r,cap3(p,vec3(.10,-.34,0.),vec3(.60,.36,0.),.10),2.);return pick(r,prism(p,vec2(.28,.44),vec2(.90,.74),vec2(.80,.08),.12),2.);',
  lineDown:
    'vec2 r=vec2(box3(p-vec3(0.,0.,-.20),vec3(1.14,1.0,.08),.07),1.);r=pick(r,cap3(p,vec3(-.84,.56,0.),vec3(-.30,.02,0.),.10),2.);r=pick(r,cap3(p,vec3(-.30,.02,0.),vec3(.10,.34,0.),.10),2.);r=pick(r,cap3(p,vec3(.10,.34,0.),vec3(.60,-.36,0.),.10),2.);return pick(r,prism(p,vec2(.28,-.44),vec2(.90,-.74),vec2(.80,-.08),.12),2.);',
  wave: 'vec2 r=vec2(box3(p-vec3(0.,0.,-.20),vec3(1.14,.92,.08),.07),1.);for(int i=0;i<14;i++){float x=-.92+float(i)*.132,x2=x+.132;r=pick(r,cap3(p,vec3(x,.46*sin(x*4.2),0.),vec3(x2,.46*sin(x2*4.2),0.),.10),2.);}return pick(r,length(p-vec3(.92,.46*sin(3.86),.04))-.17,3.);',
  pie: 'p.y+=.05;vec2 q=p.xy;vec2 r=vec2(max(disc3(p,.98,.24,.08),min(q.x,q.y)),2.);vec3 o=p-vec3(.24,.24,.20);return pick(r,max(disc3(o,.98,.24,.08),max(-o.x,-o.y)+.02),1.);',
  gauge:
    'p.y+=.2;vec2 r=vec2(max(disc3(p,1.14,.22,.10),-p.y-.10),1.);r=pick(r,max(ring3(p-vec3(0.,0.,.24),.82,.12),-p.y),2.);r=pick(r,cap3(p,vec3(0.,0.,.36),vec3(.44,.54,.36),.085),4.);r=pick(r,disc3(p-vec3(0.,0.,.32),.20,.12,.06),3.);return pick(r,box3(p-vec3(0.,-.36,0.),vec3(.84,.18,.24),.08),2.);',
  thermometer:
    'vec2 r=vec2(cap3(p,vec3(0.,-.50,0.),vec3(0.,.92,0.),.27),1.);r=pick(r,length(p-vec3(0.,-.72,0.))-.48,2.);r=pick(r,cap3(p,vec3(0.,-.66,.24),vec3(0.,.38,.24),.11),2.);for(int i=0;i<4;i++)r=pick(r,box3(p-vec3(.48,.80-float(i)*.30,0.),vec3(.14,.045,.08),.02),3.);return r;',
  percent:
    'vec2 r=vec2(cap3(p,vec3(-.66,-.88,0.),vec3(.66,.88,0.),.17),3.);r=pick(r,ring3(p-vec3(-.56,.56,0.),.34,.17),2.);return pick(r,ring3(p-vec3(.56,-.56,0.),.34,.17),2.);',
  plus:
    bigCoin +
    'r=pick(r,box3(p-vec3(0.,0.,.22),vec3(.50,.14,.09),.06),1.);return pick(r,box3(p-vec3(0.,0.,.22),vec3(.14,.50,.09),.06),1.);',
  minus: bigCoin + 'return pick(r,box3(p-vec3(0.,0.,.22),vec3(.50,.14,.09),.06),1.);',
  check:
    bigCoin +
    'r=pick(r,cap3(p,vec3(-.42,.02,.24),vec3(-.10,-.32,.24),.14),1.);return pick(r,cap3(p,vec3(-.10,-.32,.24),vec3(.46,.32,.24),.14),1.);',
  cross:
    bigCoin +
    'r=pick(r,cap3(p,vec3(-.36,-.36,.24),vec3(.36,.36,.24),.14),1.);return pick(r,cap3(p,vec3(-.36,.36,.24),vec3(.36,-.36,.24),.14),1.);',
  stop: 'vec3 q=p;q.xy*=rot(.7854);float o=max(box3(p,vec3(.98,.98,.22),.06),box3(q,vec3(.98,.98,.3),.06));vec2 r=vec2(o,2.);return pick(r,box3(p-vec3(0.,0.,.24),vec3(.56,.15,.07),.05),1.);',
  warn: 'vec2 r=vec2(prism(p,vec2(-1.14,-.82),vec2(1.14,-.82),vec2(0.,1.14),.22)-.05,2.);r=pick(r,cap3(p,vec3(0.,.44,.30),vec3(0.,-.16,.30),.13),1.);return pick(r,length(p-vec3(0.,-.52,.30))-.15,1.);',
  question:
    'vec3 h=p-vec3(0.,.48,0.);float hook=max(ring3(h,.50,.19),min(-h.x,-h.y));vec2 r=vec2(hook,2.);r=pick(r,cap3(p,vec3(0.,-.02,0.),vec3(0.,-.36,0.),.19),2.);r=pick(r,length(p-vec3(-.50,.48,0.))-.19,2.);return pick(r,length(p-vec3(0.,-.90,0.))-.23,2.);',
  person: 'vec2 r=vec2(1e5,1.);' + person(0, -0.05, 1.25, 2) + 'return r;',
  people:
    'vec2 r=vec2(1e5,1.);' +
    person(-0.62, -0.22, 0.82, 1) +
    person(0.62, -0.22, 0.82, 3) +
    'p-=vec3(0.,0.,.36);' +
    person(0, -0.1, 1.0, 2) +
    'return r;',
  crowd:
    'vec2 r=vec2(1e5,1.);for(int i=0;i<3;i++)for(int j=0;j<2;j++){vec3 c=p-vec3(-.74+float(i)*.74+float(j)*.18,-.52+float(j)*.66,-float(j)*.45);float m=(i==1&&j==0)?2.:1.;r=pick(r,length(c-vec3(0.,.36,0.))-.24,m);r=pick(r,max(cap3(c,vec3(0.,-.34,0.),vec3(0.,-.10,0.),.32),-.46-c.y),m);}return r;',
  pair:
    'vec2 r=vec2(1e5,1.);' +
    person(-0.6, -0.14, 0.95, 2) +
    person(0.6, -0.14, 0.95, 1) +
    'return r;',
  family:
    'vec2 r=vec2(1e5,1.);' +
    person(-0.66, -0.05, 0.92, 2) +
    person(0.14, -0.38, 0.58, 3) +
    person(0.72, -0.16, 0.8, 1) +
    'return r;',
  hands:
    'vec3 q=p;q.x=abs(q.x);vec2 r=vec2(box3(q-vec3(.96,-.10,0.),vec3(.30,.34,.30),.09),2.);r=pick(r,cap3(p,vec3(-.60,-.10,0.),vec3(.14,.10,.06),.24),1.);r=pick(r,cap3(p,vec3(.60,-.10,0.),vec3(-.14,-.20,.16),.23),3.);for(int i=0;i<3;i++)r=pick(r,cap3(p,vec3(-.10+float(i)*.20,.22,.14),vec3(-.02+float(i)*.20,-.12,.30),.085),1.);return r;',
  heart:
    'vec3 q=p;q.x=abs(q.x);float d=smin(length(q-vec3(.42,.32,0.))-.54,cone3(q,vec3(0.,-.90,0.),vec3(.34,.10,0.),.04,.52),.18);vec2 r=vec2(d,2.);return pick(r,length(p-vec3(-.52,.52,.46))-.11,1.);',
  medical:
    'vec2 r=vec2(box3(p,vec3(1.02,1.02,.30),.34),1.);r=pick(r,box3(p-vec3(0.,0.,.30),vec3(.64,.21,.09),.07),2.);return pick(r,box3(p-vec3(0.,0.,.30),vec3(.21,.64,.09),.07),2.);',
  bulb: 'vec2 r=vec2(length(p-vec3(0.,.38,0.))-.74,1.);r=pick(r,cone3(p,vec3(0.,-.08,0.),vec3(0.,-.56,0.),.44,.28),1.);for(int i=0;i<3;i++)r=pick(r,cyl(p-vec3(0.,-.66-float(i)*.18,0.),.33,.08,.06),3.);r=pick(r,ring3(p-vec3(0.,.40,.70),.22,.07),2.);for(int i=0;i<5;i++){float a=float(i)*.7854;r=pick(r,cap3(p,vec3(cos(a)*.98,.38+sin(a)*.98,0.),vec3(cos(a)*1.16,.38+sin(a)*1.16,0.),.065),5.);}return r;',
  brain:
    'p.y-=.06;vec3 q=p;q.x=abs(q.x);float d=length((q-vec3(.34,0.,0.))*vec3(1.,.92,1.15))-.60;d=smin(d,length(q-vec3(.40,.50,0.))-.40,.04);d=smin(d,length(q-vec3(.74,.16,0.))-.40,.04);d=smin(d,length(q-vec3(.68,-.36,0.))-.38,.04);d=smin(d,length(q-vec3(.32,-.58,0.))-.34,.04);d=max(d*.85,.05-q.x);vec2 u=q.xy;float g=length(u-vec2(clamp(u.x,.20,.66),.34+.09*sin(u.x*14.)));g=min(g,length(u-vec2(clamp(u.x,.40,1.0),-.06+.10*sin(u.x*12.+1.))));g=min(g,length(u-vec2(clamp(u.x,.12,.56),-.40+.08*sin(u.x*15.))));g=min(g,length(u-vec2(.34+.08*sin(u.y*13.),clamp(u.y,-.20,.16))));g=min(g,length(u-vec2(.52+.06*sin(u.y*15.),clamp(u.y,.52,.80))));return vec2(d,(g<.05&&p.z>0.)?4.:2.);',
  gear: 'float a=atan(p.y,p.x);float rim=.92+.13*smoothstep(-.35,.35,cos(a*10.))-.06;vec2 d=vec2(max(length(p.xy)-rim,.34-length(p.xy))+.05,abs(p.z)-.20+.05);vec2 r=vec2((min(max(d.x,d.y),0.)+length(max(d,0.))-.05)*.7,2.);return pick(r,ring3(p-vec3(0.,0.,.20),.55,.06),1.);',
  wrench:
    'p.xy*=rot(-.7);float head=max(disc3(p-vec3(0.,.70,0.),.52,.17,.08),-box3(p-vec3(0.,1.02,0.),vec3(.20,.36,.4),.05));vec2 r=vec2(head,3.);r=pick(r,box3(p-vec3(0.,-.30,0.),vec3(.19,.84,.14),.12),2.);return pick(r,ring3(p-vec3(0.,-1.02,0.),.20,.10),2.);',
  hammer:
    'p.xy*=rot(.55);vec2 r=vec2(box3(p-vec3(0.,.68,0.),vec3(.72,.30,.30),.10),3.);r=pick(r,box3(p-vec3(0.,.68,0.),vec3(.18,.33,.33),.04),1.);return pick(r,cap3(p,vec3(0.,.34,0.),vec3(0.,-1.10,0.),.16),2.);',
  scissors:
    'vec2 r=vec2(1e5,1.);for(int i=-1;i<=1;i+=2){vec3 q=p;q.xy*=rot(float(i)*.38);r=pick(r,cone3(q,vec3(0.,0.,float(i)*.07),vec3(0.,1.18,float(i)*.07),.17,.02),3.);r=pick(r,cap3(q,vec3(0.,0.,0.),vec3(0.,-.46,0.),.09),2.);r=pick(r,ring3(q-vec3(0.,-.78,0.),.30,.10),2.);}return pick(r,disc3(p-vec3(0.,0.,.18),.11,.05,.03),4.);',
  magnet:
    'p.xy*=rot(.42);vec3 c=p-vec3(0.,.14,0.);float u=max(ring3(c,.64,.27),-c.y);float legs=min(cap3(c,vec3(-.64,0.,0.),vec3(-.64,-.56,0.),.27),cap3(c,vec3(.64,0.,0.),vec3(.64,-.56,0.),.27));legs=max(legs,-(c.y+.56));vec2 r=vec2(min(u,legs),2.);vec3 q=c;q.x=abs(q.x);r=pick(r,box3(q-vec3(.64,-.74,0.),vec3(.27,.18,.27),.07),1.);return pick(r,length(p-vec3(0.,-1.14,0.))-.19,3.);',
  hook: 'vec2 r=vec2(cap3(p,vec3(.36,.90,0.),vec3(.36,-.36,0.),.11),3.);vec2 q=p.xy-vec2(-.06,-.36);r=pick(r,max(length(vec2(length(q)-.42,p.z))-.11,q.y),3.);r=pick(r,cap3(p,vec3(-.48,-.36,0.),vec3(-.48,.08,0.),.09),3.);r=pick(r,cap3(p,vec3(-.48,.10,0.),vec3(-.24,-.14,0.),.065),3.);r=pick(r,ring3(p-vec3(.36,1.06,0.),.15,.06),2.);vec3 g=p-vec3(-.48,-.02,.1);return pick(r,length(g*vec3(1.,.7,1.))-.20,2.);',
  chain:
    'p.xy*=rot(.72);vec2 r=vec2(1e5,1.);for(int i=-1;i<=1;i++){vec3 c=p-vec3(float(i)*.72,0.,0.);if(i==0)c.yz*=rot(1.35);vec2 q=vec2(c.x-clamp(c.x,-.18,.18),c.y);r=pick(r,length(vec2(length(q)-.34,c.z))-.12,i==0?3.:2.);}return r;',
  puzzle:
    'float d=box3(p-vec3(-.10,-.10,0.),vec3(.76,.76,.22),.08);d=min(d,disc3(p-vec3(-.10,.82,0.),.30,.22,.08));d=min(d,disc3(p-vec3(.80,-.10,0.),.30,.22,.08));d=max(d,-(length(p.xy-vec2(-.86,-.10))-.30));d=max(d,-(length(p.xy-vec2(-.10,-.86))-.30));vec2 r=vec2(d,2.);return pick(r,disc3(p-vec3(-.10,-.10,.22),.22,.05,.03),1.);',
  dice: 'p.xy*=rot(.2);vec2 r=vec2(box3(p,vec3(.78,.78,.62),.22),1.);for(int i=-1;i<=1;i++)r=pick(r,length(p-vec3(float(i)*.36,float(i)*.36,.62))-.13,2.);r=pick(r,length(p-vec3(-.36,.36,.62))-.13,2.);return pick(r,length(p-vec3(.36,-.36,.62))-.13,2.);',
  trophy:
    'vec2 r=vec2(max(length((p-vec3(0.,.76,0.))*vec3(1.,.78,1.))-.72,p.y-.72),2.);r=pick(r,ring3(p-vec3(0.,.73,0.),.66,.07),1.);vec3 q=p;q.x=abs(q.x);r=pick(r,max(ring3(q-vec3(.68,.42,0.),.30,.08),.62-q.x),3.);r=pick(r,cap3(p,vec3(0.,.02,0.),vec3(0.,-.50,0.),.14),3.);r=pick(r,cyl(p-vec3(0.,-.66,0.),.34,.12,.07),2.);return pick(r,box3(p-vec3(0.,-.96,0.),vec3(.54,.17,.40),.06),1.);',
  crown:
    'p.y+=.05;vec2 r=vec2(box3(p-vec3(0.,-.50,0.),vec3(.98,.30,.30),.09),2.);for(int i=-1;i<=1;i++){float x=float(i)*.64;r=pick(r,prism(p,vec2(x-.38,-.26),vec2(x+.38,-.26),vec2(x*1.34,.62),.20),2.);r=pick(r,length(p-vec3(x*1.34,.72,0.))-.15,1.);r=pick(r,length(p-vec3(x,-.50,.31))-.12,3.);}return r;',
  diamond:
    'float a=max((abs(p.x)-1.14)*.707+(p.y-.22)*.707,max(p.y-.86,.22-p.y));vec2 r=vec2(slab(a,p.z,.28,.07),1.);r=pick(r,prism(p,vec2(-1.14,.20),vec2(1.14,.20),vec2(0.,-1.10),.28),2.);return pick(r,prism(p-vec3(0.,0.,.08),vec2(-.46,.16),vec2(.46,.16),vec2(0.,-.82),.26),5.);',
  flag: 'vec2 r=vec2(cap3(p,vec3(-.66,-1.04,0.),vec3(-.66,1.08,0.),.08),3.);vec3 g=p;g.z-=.10*sin(g.x*3.6);r=pick(r,box3(g-vec3(.14,.60,0.),vec3(.78,.46,.07),.04)*.85,2.);r=pick(r,disc3(g-vec3(.10,.60,.07),.17,.05,.03),1.);r=pick(r,length(p-vec3(-.66,1.14,0.))-.14,1.);return pick(r,cyl(p-vec3(-.66,-1.08,0.),.44,.10,.06),2.);',
  target:
    'vec2 r=vec2(disc3(p,1.06,.16,.08),2.);r=pick(r,disc3(p-vec3(0.,0.,.08),.76,.13,.05),1.);r=pick(r,disc3(p-vec3(0.,0.,.14),.46,.13,.05),2.);r=pick(r,disc3(p-vec3(0.,0.,.22),.17,.11,.05),1.);r=pick(r,cap3(p,vec3(0.,0.,.34),vec3(.80,.80,.72),.06),3.);return pick(r,cone3(p,vec3(.72,.72,.68),vec3(.98,.98,.82),.02,.22),5.);',
  signpost:
    'vec2 r=vec2(cap3(p,vec3(0.,-1.12,0.),vec3(0.,1.02,0.),.11),3.);r=pick(r,min(box3(p-vec3(.42,.56,.14),vec3(.50,.26,.10),.06),prism(p-vec3(0.,.56,.14),vec2(.90,-.30),vec2(.90,.30),vec2(1.22,0.),.10)),2.);r=pick(r,min(box3(p-vec3(-.42,-.12,.14),vec3(.50,.26,.10),.06),prism(p-vec3(0.,-.12,.14),vec2(-.90,.30),vec2(-.90,-.30),vec2(-1.22,0.),.10)),1.);return pick(r,cyl(p-vec3(0.,-1.14,0.),.46,.09,.06),2.);',
  stairs:
    'vec2 r=vec2(1e5,1.);for(int i=0;i<4;i++){float h=.22+float(i)*.24;r=pick(r,box3(p-vec3(-.78+float(i)*.52,-1.0+h,0.),vec3(.25,h,.38),.06),mod(float(i),2.)<.5?2.:1.);}return pick(r,length(p-vec3(.78,1.12,0.))-.22,3.);',
  podium:
    'vec2 r=vec2(box3(p-vec3(0.,-.56,0.),vec3(.34,.56,.34),.06),2.);r=pick(r,box3(p-vec3(-.70,-.76,0.),vec3(.34,.36,.34),.06),1.);r=pick(r,box3(p-vec3(.70,-.86,0.),vec3(.34,.26,.34),.06),3.);r=pick(r,length(p-vec3(0.,.42,0.))-.34,5.);r=pick(r,length(p-vec3(-.70,-.14,0.))-.24,3.);return pick(r,length(p-vec3(.70,-.36,0.))-.22,1.);',
  funnel:
    'vec2 r=vec2(cone3(p,vec3(0.,.70,0.),vec3(0.,-.30,0.),.90,.18),2.);r=pick(r,ring3(vec3(p.x,p.z,p.y-.74),.90,.08),3.);r=pick(r,cyl(p-vec3(0.,-.56,0.),.19,.34,.06),3.);r=pick(r,length(p-vec3(-.34,1.14,0.))-.20,1.);r=pick(r,length(p-vec3(.30,1.02,.2))-.16,3.);return pick(r,length(p-vec3(0.,-1.16,0.))-.18,5.);',
  drop: 'vec2 r=vec2(smin(length(p-vec3(0.,-.34,0.))-.76,cone3(p,vec3(0.,-.10,0.),vec3(0.,1.14,0.),.64,.03),.12),2.);return pick(r,length(p-vec3(-.30,-.26,.68))-.13,1.);',
  faucet:
    'vec2 r=vec2(cap3(p,vec3(-1.10,.44,0.),vec3(.34,.44,0.),.22),3.);r=pick(r,cap3(p,vec3(.34,.44,0.),vec3(.46,.02,0.),.22),3.);r=pick(r,cap3(p,vec3(-.28,.52,0.),vec3(-.28,.92,0.),.09),3.);r=pick(r,cap3(p,vec3(-.62,.96,0.),vec3(.06,.96,0.),.11),2.);return pick(r,smin(length(p-vec3(.48,-.78,0.))-.30,cone3(p,vec3(.48,-.70,0.),vec3(.48,-.20,0.),.24,.02),.06),5.);',
  flame:
    'vec2 r=vec2(smin(length(p-vec3(0.,-.40,0.))-.70,cone3(p,vec3(-.05,-.20,0.),vec3(.22,1.16,0.),.58,.03),.16),2.);r=pick(r,cone3(p,vec3(-.66,-.30,0.),vec3(-.56,.56,0.),.28,.02),2.);return pick(r,smin(length(p-vec3(0.,-.56,.52))-.34,cone3(p,vec3(0.,-.44,.52),vec3(.04,.14,.52),.26,.02),.08),1.);',
  cloud:
    'float d=length(p-vec3(-.56,-.08,0.))-.48;d=smin(d,length(p-vec3(.08,.28,0.))-.66,.08);d=smin(d,length(p-vec3(.66,-.06,0.))-.46,.08);d=smin(d,box3(p-vec3(.04,-.30,0.),vec3(.82,.24,.34),.2),.08);vec2 r=vec2(d,1.);for(int i=0;i<3;i++)r=pick(r,cap3(p,vec3(-.46+float(i)*.48,-.76,0.),vec3(-.58+float(i)*.48,-1.14,0.),.085),2.);return r;',
  bolt: 'vec2 r=vec2(min(prism(p,vec2(.10,1.16),vec2(-.66,-.08),vec2(.14,-.08),.18),prism(p,vec2(-.14,.14),vec2(.66,.14),vec2(-.10,-1.16),.18)),2.);return pick(r,length(p-vec3(.82,.82,0.))-.13,5.);',
  balloon:
    'vec3 e=p-vec3(0.,.30,0.);e.y*=.86;vec2 r=vec2((length(e)-.80)*.86,2.);r=pick(r,cone3(p,vec3(0.,-.66,0.),vec3(0.,-.48,0.),.17,.04),2.);r=pick(r,cap3(p,vec3(0.,-.68,0.),vec3(.14,-.94,0.),.025),3.);r=pick(r,cap3(p,vec3(.14,-.94,0.),vec3(-.02,-1.18,0.),.025),3.);return pick(r,length(p-vec3(-.34,.66,.62))-.11,1.);',
  bubbles:
    'vec2 r=vec2(box3(p-vec3(.34,.44,-.28),vec3(.84,.56,.14),.30),3.);r=pick(r,prism(p-vec3(0.,0.,-.28),vec2(.60,-.06),vec2(1.02,-.06),vec2(1.12,-.50),.11),3.);r=pick(r,box3(p-vec3(-.18,-.18,.14),vec3(.96,.64,.18),.34),2.);r=pick(r,prism(p-vec3(0.,0.,.14),vec2(-.86,-.62),vec2(-.34,-.76),vec2(-.98,-1.24),.15),2.);for(int i=-1;i<=1;i++)r=pick(r,length(p-vec3(-.18+float(i)*.40,-.18,.32))-.12,1.);return r;',
  anchor:
    'vec2 r=vec2(cap3(p,vec3(0.,-1.0,0.),vec3(0.,.78,0.),.14),2.);r=pick(r,ring3(p-vec3(0.,1.0,0.),.23,.095),3.);r=pick(r,cap3(p,vec3(-.52,.46,0.),vec3(.52,.46,0.),.10),3.);vec3 c=p-vec3(0.,-.26,0.);r=pick(r,max(ring3(c,.84,.135),c.y+.12),2.);vec3 q=p;q.x=abs(q.x);return pick(r,cone3(q,vec3(.82,-.42,0.),vec3(.92,.08,0.),.27,.02),2.);',
  tree: 'vec2 r=vec2(cap3(p,vec3(0.,-1.0,0.),vec3(0.,-.10,0.),.16),3.);float leaf=length(p-vec3(0.,.52,0.))-.62;leaf=smin(leaf,length(p-vec3(-.56,.18,.1))-.42,.1);leaf=smin(leaf,length(p-vec3(.56,.22,.05))-.44,.1);leaf=smin(leaf,length(p-vec3(.18,.94,-.1))-.36,.1);r=pick(r,leaf,2.);r=pick(r,disc3(p-vec3(-.30,.58,.60),.14,.07,.05),1.);r=pick(r,disc3(p-vec3(.42,.30,.52),.14,.07,.05),1.);return pick(r,cyl(p-vec3(0.,-1.10,0.),.92,.10,.07),1.);',
  sprout:
    'vec2 r=vec2(cyl(p-vec3(0.,-.84,0.),.62,.30,.10),2.);r=pick(r,cyl(p-vec3(0.,-.54,0.),.70,.09,.06),3.);r=pick(r,cap3(p,vec3(0.,-.46,0.),vec3(.02,.36,0.),.09),1.);vec3 a=p-vec3(-.46,.48,0.);a.xy*=rot(.5);r=pick(r,(length(a*vec3(1.,1.9,2.2))-.48)*.5,5.);vec3 b=p-vec3(.46,.72,0.);b.xy*=rot(-.6);return pick(r,(length(b*vec3(1.,1.9,2.2))-.52)*.5,5.);',
  iceberg:
    'float ang=atan(p.z,p.x);float facet=1.+.09*cos(ang*5.)+.05*cos(ang*3.+1.);float rr=length(p.xz)/facet;float top=max((rr-max(.62*(1.-(p.y-.14)/.92),0.))*.62,max(.14-p.y,p.y-1.04))-.03;float bot=max((rr-max(1.00*(1.-pow(clamp((-p.y-.14)/1.20,0.,1.),1.7)),0.))*.55,max(p.y+.14,-p.y-1.34))-.04;vec2 r=vec2(top,1.);r=pick(r,bot,2.);return pick(r,cap3(p,vec3(-1.14,.04,.5),vec3(1.14,.04,.5),.05),3.);',
  mountain:
    'vec2 r=vec2(prism(p-vec3(0.,0.,-.2),vec2(-1.20,-.86),vec2(.48,-.86),vec2(-.36,.82),.24),2.);r=pick(r,prism(p-vec3(0.,0.,.2),vec2(-.24,-.86),vec2(1.22,-.86),vec2(.52,.36),.24),3.);r=pick(r,prism(p-vec3(0.,0.,.06),vec2(-.66,.22),vec2(-.06,.22),vec2(-.36,.82),.22),1.);return pick(r,length(p-vec3(.66,.90,-.2))-.24,5.);',
  lemon:
    'p.xy*=rot(.5);float d=length(p*vec3(.80,1.04,1.04))-.78;d=smin(d,length(p-vec3(1.02,0.,0.))-.14,.16);d=smin(d,length(p+vec3(1.02,0.,0.))-.14,.16);vec2 r=vec2(d*.9,2.);vec3 l=p-vec3(-.34,.86,0.);l.xy*=rot(-.4);r=pick(r,(length(l*vec3(1.,2.2,2.4))-.40)*.45,5.);return pick(r,length(p-vec3(-.30,.34,.68))-.11,1.);',
  swan:
    'vec2 r=vec2(length((p-vec3(.16,-.46,0.))*vec3(.72,1.,1.))-.60,2.);r=pick(r,cap3(p,vec3(-.42,-.40,0.),vec3(-.66,.24,0.),.18),2.);r=pick(r,cap3(p,vec3(-.66,.24,0.),vec3(-.36,.70,0.),.17),2.);r=pick(r,length(p-vec3(-.48,.78,0.))-.25,2.);r=pick(r,cone3(p,vec3(-.66,.76,0.),vec3(-1.12,.56,0.),.15,.04),1.);r=pick(r,length(p-vec3(-.50,.86,.22))-.065,1.);r=pick(r,prism(p-vec3(0.,0.,.52),vec2(-.14,-.28),vec2(1.20,.34),vec2(.46,-.68),.10),2.);r=pick(r,cap3(p,vec3(.34,-.40,.66),vec3(1.00,.18,.64),.03),3.);r=pick(r,cap3(p,vec3(.44,-.52,.66),vec3(.96,-.12,.64),.03),3.);return pick(r,cap3(p,vec3(-1.14,-1.08,.3),vec3(1.14,-1.08,.3),.06),3.);',
  rhino:
    'vec2 r=vec2(box3(p-vec3(.32,.02,0.),vec3(.78,.54,.44),.42),2.);r=pick(r,cone3(p,vec3(-.30,.08,.02),vec3(-.90,-.30,.02),.46,.27),2.);r=pick(r,cone3(p,vec3(-.98,-.18,.06),vec3(-1.22,.30,.06),.19,.10),1.);r=pick(r,cone3(p,vec3(-1.22,.30,.06),vec3(-1.12,.76,.06),.10,.005),1.);r=pick(r,cone3(p,vec3(-.74,-.02,.06),vec3(-.74,.34,.06),.11,.01),1.);r=pick(r,cap3(p,vec3(-.30,.44,.24),vec3(-.24,.60,.24),.13),2.);r=pick(r,length(p-vec3(-.62,-.04,.40))-.07,4.);vec3 l=p-vec3(.30,-.62,0.);l.x=abs(l.x)-.48;l.z=abs(l.z)-.22;r=pick(r,cap3(l,vec3(0.,.14,0.),vec3(0.,-.28,0.),.21),2.);return pick(r,cap3(p,vec3(1.08,.16,0.),vec3(1.28,-.36,0.),.05),3.);',
  snake:
    'vec2 r=vec2(1e5,1.);for(int i=0;i<3;i++)r=pick(r,length(vec2(length(p.xz)-(.78-float(i)*.14),p.y+.92-float(i)*.24))-.17,2.);r=pick(r,cap3(p,vec3(.36,-.42,.2),vec3(.06,.30,.2),.18),2.);r=pick(r,length((p-vec3(.06,.66,.2))*vec3(.80,1.,1.9))*.8-.34,2.);r=pick(r,length(p-vec3(-.10,.78,.40))-.07,1.);r=pick(r,length(p-vec3(.22,.78,.40))-.07,1.);return pick(r,cap3(p,vec3(.06,.44,.42),vec3(.06,.12,.56),.035),5.);',
  fish: 'vec2 r=vec2(length((p-vec3(-.14,0.,0.))*vec3(.72,1.15,1.6))*.65-.50,2.);r=pick(r,prism(p,vec2(.62,0.),vec2(1.20,.56),vec2(1.20,-.56),.10),3.);r=pick(r,prism(p,vec2(-.40,.42),vec2(.30,.42),vec2(.16,.88),.08),3.);r=pick(r,length(p-vec3(-.66,.14,.28))-.11,1.);return pick(r,length(p-vec3(-.70,.15,.38))-.055,4.);',
  ghost:
    'float d=max(cap3(p,vec3(0.,-.80,0.),vec3(0.,.28,0.),.72),-.86-p.y);vec2 r=vec2(d,1.);for(int i=-1;i<=1;i++)r=pick(r,length(p-vec3(float(i)*.46,-.90,0.))-.24,1.);vec3 q=p;q.x=abs(q.x);r=pick(r,length((q-vec3(.26,.34,.68))*vec3(1.,.72,1.))-.11,4.);return pick(r,length(p-vec3(0.,-.06,.72))-.11,2.);',
  mask: 'vec3 m=p;m.z+=.18*m.x*m.x;vec2 ax=vec2(abs(m.x),m.y);float mk=(length((ax-vec2(.46,.02))*vec2(1.,1.2))-.66)*.85;mk=smin(mk,length((ax-vec2(0.,.12))*vec2(1.,1.3))-.36,.10);mk=max(mk,-(length((ax-vec2(.46,.04))*vec2(1.,1.9))-.21));vec2 r=vec2(slab(mk,m.z,.13,.09)*.8,2.);return pick(r,cap3(p,vec3(1.02,-.20,0.),vec3(1.20,-1.16,0.),.07),3.);',
  porridge:
    'vec2 r=vec2(max(length(p-vec3(0.,-.06,0.))-1.0,p.y+.14),2.);r=pick(r,cyl(p-vec3(0.,-.14,0.),1.04,.09,.06),1.);r=pick(r,cyl(p-vec3(0.,-1.04,0.),.50,.11,.07),3.);r=pick(r,cap3(p,vec3(.20,0.,.2),vec3(1.0,.86,.2),.085),3.);r=pick(r,length(p-vec3(-.34,.42,0.))-.16,5.);return pick(r,length(p-vec3(-.14,.76,0.))-.12,5.);',
  car: 'p.y+=.1;vec2 r=vec2(box3(p-vec3(0.,-.20,0.),vec3(1.12,.36,.48),.22),2.);r=pick(r,box3(p-vec3(-.08,.30,0.),vec3(.62,.34,.44),.26),2.);r=pick(r,box3(p-vec3(-.34,.32,.44),vec3(.22,.19,.03),.02),1.);r=pick(r,box3(p-vec3(.20,.32,.44),vec3(.22,.19,.03),.02),1.);vec3 a=p;a.x=abs(a.x)-.66;a.y+=.56;a.z=abs(a.z)-.44;r=pick(r,disc3(a,.30,.13,.09),4.);return pick(r,disc3(a-vec3(0.,0.,.13),.13,.04,.02),3.);',
  cars: 'vec2 r=vec2(1e5,1.);for(int i=-1;i<=1;i+=2){float s=float(i);vec3 c=p-vec3(s*.66,-.34,0.);float m=s<0.?2.:3.;r=pick(r,box3(c,vec3(.52,.26,.40),.16),m);r=pick(r,box3(c-vec3(s*.10,.36,0.),vec3(.30,.24,.36),.18),m);vec3 a=c;a.x=abs(a.x)-.30;a.y+=.30;a.z=abs(a.z)-.36;r=pick(r,disc3(a,.20,.11,.07),4.);}return pick(r,min(prism(p,vec2(-.20,.60),vec2(.20,.60),vec2(0.,.96),.12),prism(p,vec2(-.20,.60),vec2(.20,.60),vec2(0.,.24),.12)),5.);',
  bus: 'vec2 r=vec2(box3(p,vec3(1.10,.70,.48),.26),2.);for(int i=0;i<3;i++)r=pick(r,box3(p-vec3(-.62+float(i)*.60,.22,.47),vec3(.24,.23,.035),.03),1.);r=pick(r,box3(p-vec3(0.,-.22,.48),vec3(1.0,.045,.02),.015),3.);vec3 a=p;a.x=abs(a.x)-.64;a.y+=.70;a.z=abs(a.z)-.44;r=pick(r,disc3(a,.28,.13,.09),4.);return pick(r,disc3(a-vec3(0.,0.,.13),.12,.04,.03),3.);',
  rocket:
    'p.xy*=rot(-.5);vec2 r=vec2(cap3(p,vec3(0.,-.40,0.),vec3(0.,.56,0.),.40),1.);r=pick(r,cone3(p,vec3(0.,.64,0.),vec3(0.,1.26,0.),.38,.01),2.);vec3 q=p;q.x=abs(q.x);r=pick(r,prism(q,vec2(.30,-.10),vec2(.82,-.78),vec2(.30,-.62),.09),2.);r=pick(r,disc3(p-vec3(0.,.26,.38),.19,.07,.04),3.);return pick(r,cone3(p,vec3(0.,-.86,0.),vec3(0.,-1.40,0.),.26,.01),5.);',
  snail:
    'vec3 s=p-vec3(.14,.02,0.);vec2 r=vec2(disc3(s,.74,.28,.24),2.);r=pick(r,ring3(s-vec3(0.,0.,.27),.50,.085),1.);r=pick(r,ring3(s-vec3(.04,.02,.29),.24,.075),1.);r=pick(r,cap3(p,vec3(-.66,-.76,0.),vec3(1.06,-.76,0.),.21),3.);r=pick(r,cap3(p,vec3(-.66,-.72,0.),vec3(-.94,-.12,0.),.19),3.);r=pick(r,cap3(p,vec3(-.94,-.12,0.),vec3(-1.12,.28,.1),.045),3.);return pick(r,length(p-vec3(-1.13,.30,.1))-.11,1.);',
  gap: 'vec2 r=vec2(box3(p-vec3(-.86,-.70,0.),vec3(.44,.46,.44),.08),2.);r=pick(r,box3(p-vec3(.86,-.70,0.),vec3(.44,.46,.44),.08),2.);r=pick(r,length(p-vec3(-.82,.02,0.))-.24,1.);r=pick(r,max(ring3(p-vec3(0.,-.06,0.),.82,.04),-p.y),3.);return pick(r,prism(p,vec2(.62,.14),vec2(1.02,.14),vec2(.90,-.20),.06),5.);',
  bridge:
    'vec2 r=vec2(box3(p-vec3(0.,.06,0.),vec3(1.22,.11,.44),.05),2.);vec3 q=p;q.x=abs(q.x);r=pick(r,box3(q-vec3(.76,.14,0.),vec3(.11,.82,.50),.05),3.);r=pick(r,max(ring3(p-vec3(0.,.92,.4),.76,.055),p.y-.92),1.);r=pick(r,cap3(p,vec3(0.,.16,.4),vec3(0.,.24,.4),.05),1.);return pick(r,cap3(p,vec3(-1.14,-.96,.4),vec3(1.14,-.96,.4),.07),5.);',
  net: 'vec2 r=vec2(length(p)-.46,2.);for(int i=0;i<5;i++){float a=float(i)*1.2566+.4;vec3 n=vec3(cos(a)*1.02,sin(a)*1.02,.3*cos(a*2.));r=pick(r,cap3(p,vec3(0.),n,.07),3.);r=pick(r,length(p-n)-.24,i==4?1.:2.);}return r;',
  tower:
    'vec2 r=vec2(1e5,1.);for(int i=0;i<5;i++){vec3 c=p-vec3(.07*sin(float(i)*2.4),-.94+float(i)*.42,0.);c.xz*=rot(float(i)*.35);r=pick(r,box3(c,vec3(.56-float(i)*.04,.19,.40),.06),mod(float(i),2.)<.5?2.:1.);}vec3 t=p-vec3(.74,1.06,.1);t.xy*=rot(-.6);return pick(r,box3(t,vec3(.30,.18,.30),.06),3.);',
  renew:
    'vec2 r=vec2(1e5,1.);for(int i=0;i<2;i++){vec3 q=p;if(i==1)q.xy=-q.xy;float a=atan(q.y,q.x);float arc=length(vec2(length(q.xy)-.92,q.z))-.15;arc=max(arc,max(.35-a,a-2.75));vec3 s=vec3(cos(.35)*.92,sin(.35)*.92,0.),dir=vec3(sin(.35),-cos(.35),0.);arc=min(arc,cone3(q,s,s+dir*.52,.32,.02));r=pick(r,arc,i==0?2.:3.);}return pick(r,length(p)-.20,1.);',
  swap: 'vec2 r=vec2(box3(p-vec3(-.16,.46,0.),vec3(.76,.17,.20),.09),2.);r=pick(r,prism(p,vec2(.50,.02),vec2(.50,.90),vec2(1.18,.46),.20),2.);r=pick(r,box3(p-vec3(.16,-.46,0.),vec3(.76,.17,.20),.09),1.);return pick(r,prism(p,vec2(-.50,-.90),vec2(-.50,-.02),vec2(-1.18,-.46),.20),1.);',
  back: 'vec3 c=p-vec3(.16,0.,0.);float bend=max(length(vec2(length(c.xy)-.56,c.z))-.18,-c.x);float top=cap3(c,vec3(0.,.56,0.),vec3(-.60,.56,0.),.18);float low=cap3(c,vec3(0.,-.56,0.),vec3(-.72,-.56,0.),.18);float head=cone3(c,vec3(-.60,.56,0.),vec3(-1.30,.56,0.),.46,.02);vec2 r=vec2(min(min(bend,top),min(low,head)),2.);return pick(r,length(p-vec3(-.90,-.56,0.))-.20,1.);',
  split:
    'vec2 r=vec2(cap3(p,vec3(0.,-1.08,0.),vec3(0.,-.20,0.),.17),3.);for(int i=-1;i<=1;i++){float s=float(i);vec3 e=vec3(s*.80,.62,0.);r=pick(r,cap3(p,vec3(0.,-.20,0.),e,.13),i==0?2.:1.);r=pick(r,cone3(p,e,e+vec3(s*.30,.44,0.),.30,.02),i==0?2.:1.);}return r;',
  up: arrow(1, 2),
  down: arrow(-1, 2),
  updown:
    'vec2 r=vec2(1e5,1.);for(int i=-1;i<=1;i+=2){float s=float(i);vec3 q=p-vec3(s*.56,s*.06,0.);q.y*=-s;r=pick(r,box3(q-vec3(0.,-.34,0.),vec3(.18,.56,.16),.07),s<0.?2.:1.);r=pick(r,prism(q,vec2(-.48,.14),vec2(.48,.14),vec2(0.,.88),.16),s<0.?2.:1.);}return r;',
  uibait:
    'vec2 r=vec2(box3(p,vec3(.90,1.12,.10),.14),1.);r=pick(r,box3(p-vec3(0.,.66,.11),vec3(.52,.09,.04),.03),3.);r=pick(r,box3(p-vec3(0.,.32,.11),vec3(.36,.05,.03),.02),3.);r=pick(r,box3(p-vec3(0.,-.20,.16),vec3(.70,.30,.10),.22),2.);r=pick(r,box3(p-vec3(0.,-.20,.27),vec3(.36,.07,.04),.03),1.);return pick(r,box3(p-vec3(0.,-.80,.11),vec3(.18,.035,.02),.02),3.);',
  baittag:
    'vec2 r=vec2(cap3(p,vec3(.24,1.10,0.),vec3(.24,.22,0.),.09),3.);r=pick(r,ring3(p-vec3(.24,1.22,0.),.14,.055),2.);vec2 q=p.xy-vec2(-.10,.22);r=pick(r,max(length(vec2(length(q)-.34,p.z))-.095,q.y),3.);r=pick(r,cap3(p,vec3(-.44,.22,0.),vec3(-.44,.60,0.),.08),3.);r=pick(r,cap3(p,vec3(-.44,.60,0.),vec3(-.24,.36,0.),.055),3.);r=pick(r,cap3(p,vec3(-.10,-.12,0.),vec3(.02,-.34,.16),.04),1.);vec3 t=p-vec3(.10,-.72,.18);t.xy*=rot(.22);float d=min(box3(t-vec3(0.,-.10,0.),vec3(.58,.40,.13),.07),prism(t,vec2(-.58,.26),vec2(.58,.26),vec2(0.,.66),.13));r=pick(r,max(d,.11-length(t.xy-vec2(0.,.34))),2.);r=pick(r,box3(t-vec3(0.,.0,.14),vec3(.36,.08,.03),.03),1.);return pick(r,box3(t-vec3(0.,-.28,.14),vec3(.26,.055,.03),.02),1.);',
  planet:
    'vec2 r=vec2(length(p)-.74,2.);r=pick(r,length(p-vec3(-.28,.28,.60))-.17,1.);r=pick(r,length(p-vec3(.26,-.22,.66))-.11,1.);vec3 q=p;q.xy*=rot(.36);q.yz*=rot(1.22);return pick(r,ring3(q,1.14,.075),3.);',
  star:
    'vec2 q=p.xy;q.x=abs(q.x);vec2 k1=vec2(.809,-.588),k2=vec2(-.809,-.588);q-=2.*max(dot(k1,q),0.)*k1;q-=2.*max(dot(k2,q),0.)*k2;q.x=abs(q.x);q.y-=1.14;vec2 ba=.48*vec2(.588,.809)-vec2(0.,1.);float h=clamp(dot(q,ba)/dot(ba,ba),0.,1.14);float d=length(q-ba*h)*sign(q.y*ba.x-q.x*ba.y);vec2 r=vec2(slab(d,p.z,.24,.12),2.);return pick(r,length(p-vec3(-.14,.18,.24))-.12,1.);',
  comet:
    'vec3 h=vec3(.46,-.44,0.);vec2 r=vec2(length(p-h)-.46,1.);r=pick(r,cone3(p,h,vec3(-1.10,.98,0.),.36,.02),2.);r=pick(r,cone3(p,h+vec3(-.20,-.20,0.),vec3(-1.14,.34,0.),.17,.01),3.);return pick(r,cone3(p,h+vec3(.14,.22,0.),vec3(-.30,1.14,0.),.17,.01),3.);',
  moon:
    'float d=max(length(p.xy)-1.02,-(length(p.xy-vec2(.52,.34))-.86));vec2 r=vec2(slab(d,p.z,.24,.12),2.);r=pick(r,length(p-vec3(.52,.40,0.))-.13,1.);r=pick(r,length(p-vec3(.86,-.06,0.))-.08,3.);return pick(r,length(p-vec3(-.52,-.30,.24))-.12,3.);',
  satellite:
    'p.xy*=rot(.42);vec2 r=vec2(box3(p,vec3(.34,.44,.30),.10),3.);vec3 a=p;a.x=abs(a.x);r=pick(r,box3(a-vec3(.92,0.,0.),vec3(.46,.32,.05),.03),2.);r=pick(r,box3(a-vec3(.92,0.,.05),vec3(.03,.30,.02),.01),1.);r=pick(r,cap3(a,vec3(.30,0.,0.),vec3(.50,0.,0.),.06),1.);r=pick(r,cap3(p,vec3(0.,.44,0.),vec3(0.,.80,0.),.04),3.);r=pick(r,length(p-vec3(0.,.86,0.))-.12,1.);return pick(r,disc3(p-vec3(0.,-.04,.30),.18,.06,.03),2.);',
  dish:
    'vec3 q=p-vec3(0.,.10,0.);q.xy*=rot(.55);float b=max(abs(length(q-vec3(0.,.78,0.))-1.02)-.08,q.y-.20);vec2 r=vec2(b*.9,2.);r=pick(r,cap3(q,vec3(0.,-.22,0.),vec3(0.,.56,0.),.05),3.);r=pick(r,length(q-vec3(0.,.62,0.))-.14,1.);r=pick(r,cone3(p,vec3(0.,-.16,0.),vec3(0.,-1.02,0.),.12,.34),3.);return pick(r,cyl(p-vec3(0.,-1.10,0.),.56,.08,.05),2.);',
  wing:
    'float x=p.x+.04;float t=clamp((x+1.06)/2.28,0.,1.);float top=.66*pow(max(1.-t,0.),.85)*sqrt(t)*1.75-.06*t;float bot=-.17*sqrt(t)*(1.-t)*2.-.06*t;float d=max(max(p.y-top,bot-p.y),max(-1.06-x,x-1.22))*.6;vec2 r=vec2(slab(d,p.z,.34,.10),2.);for(int k=0;k<2;k++){float base=k==0?.74:-.56;float amp=k==0?.34:.06;for(int i=0;i<8;i++){float x0=-1.22+float(i)*.305;float x1=x0+.305;float y0=base+amp*exp(-(x0+.3)*(x0+.3)*1.6);float y1=base+amp*exp(-(x1+.3)*(x1+.3)*1.6);r=pick(r,cap3(p,vec3(x0,y0,0.),vec3(x1,y1,0.),.055),3.);}}return r;',
  runway:
    'float d=min(tri2(p.xy,vec2(-.86,-1.14),vec2(.86,-1.14),vec2(.34,1.14)),tri2(p.xy,vec2(-.86,-1.14),vec2(.34,1.14),vec2(-.34,1.14)));vec2 r=vec2(slab(d,p.z,.14,.06),2.);for(int i=0;i<3;i++){float f=float(i);r=pick(r,box3(p-vec3(0.,-.72+f*.66,.16),vec3(.09-f*.022,.20-f*.035,.04),.02),1.);}vec3 e=p;e.x=abs(e.x);for(int i=0;i<3;i++){float f=float(i);r=pick(r,length(e-vec3(.92-f*.21,-.90+f*.86,.14))-(.10-f*.018),5.);}return r;',
  hole:
    'vec2 r=vec2(length(p)-.62,4.);vec3 q=p;q.xy*=rot(.24);q.yz*=rot(1.42);float a=max(abs(length(q.xy)-1.02)-.26,abs(q.z)-.045);r=pick(r,a*.8,2.);r=pick(r,ring3(q,.80,.055),1.);r=pick(r,max(ring3(p,.74,.05),-p.y+.10),1.);return pick(r,length(p-vec3(1.02,.82,0.))-.10,1.);',
  rock:
    'vec3 q=p;q.xy*=rot(.4);float d=length(q*vec3(.92,1.08,1.))-.86+.07*sin(q.x*5.)*sin(q.y*6.)*sin(q.z*5.+1.);d=max(d,-(length(q-vec3(-.28,.24,.88))-.34));d=max(d,-(length(q-vec3(.40,-.20,.80))-.26));d=max(d,-(length(q-vec3(.02,-.52,.72))-.18));return vec2(d*.8,2.);',
  constellation:
    'vec2 r=vec2(1e5,1.);vec3 a=vec3(-1.02,-.62,0.),b=vec3(-.46,.10,0.),c=vec3(.16,-.28,0.),d=vec3(.52,.62,0.),e=vec3(1.04,.86,0.),f=vec3(.82,-.66,0.);r=pick(r,min(min(cap3(p,a,b,.05),cap3(p,b,c,.05)),min(cap3(p,c,d,.05),min(cap3(p,d,e,.05),cap3(p,c,f,.05)))),3.);r=pick(r,length(p-a)-.19,2.);r=pick(r,length(p-b)-.26,1.);r=pick(r,length(p-c)-.19,2.);r=pick(r,length(p-d)-.30,2.);r=pick(r,length(p-e)-.16,1.);return pick(r,length(p-f)-.20,2.);',
  roof:
    'vec2 r=vec2(box3(p-vec3(0.,-1.00,0.),vec3(1.00,.12,.46),.05),3.);for(int i=-1;i<=1;i++)r=pick(r,cap3(p,vec3(float(i)*.66,-.86,.20),vec3(float(i)*.66,.02,.20),.10),2.);r=pick(r,box3(p-vec3(0.,-.36,-.12),vec3(.68,.48,.14),.05),1.);float d=min(tri2(p.xy,vec2(-1.22,.02),vec2(1.22,.02),vec2(.62,.70)),tri2(p.xy,vec2(-1.22,.02),vec2(.62,.70),vec2(-.62,.70)));r=pick(r,slab(d,p.z,.44,.07),2.);r=pick(r,box3(p-vec3(0.,.76,0.),vec3(.70,.10,.20),.08),1.);vec3 s=p;s.x=abs(s.x);return pick(r,cap3(s,vec3(.92,.10,.40),vec3(1.30,.30,.40),.08),1.);',
  wall:
    'vec2 r=vec2(box3(p-vec3(0.,-.36,0.),vec3(1.16,.66,.30),.06),2.);for(int i=0;i<4;i++)r=pick(r,box3(p-vec3(-.87+float(i)*.58,.48,0.),vec3(.20,.22,.30),.05),2.);r=pick(r,box3(p-vec3(0.,.28,.31),vec3(1.14,.05,.03),.02),3.);float g=min(box3(p-vec3(0.,-.72,.28),vec3(.30,.30,.08),.02),disc3(p-vec3(0.,-.42,.28),.30,.08,.02));r=pick(r,g,4.);return pick(r,ring3(p-vec3(0.,-.42,.34),.34,.05)+max(-(p.y+.42),0.),1.);',
  scroll:
    'vec2 r=vec2(box3(p,vec3(.78,.86,.05),.02),1.);vec3 q=p;q.y=abs(q.y);r=pick(r,cap3(q,vec3(-.82,.92,.06),vec3(.82,.92,.06),.17),2.);r=pick(r,cap3(q,vec3(-1.06,.92,.06),vec3(.00,.92,.06),.07),3.);r=pick(r,cap3(q,vec3(0.,.92,.06),vec3(1.06,.92,.06),.07),3.);for(int i=0;i<4;i++)r=pick(r,box3(p-vec3(.42-float(i)*.28,.02,.07),vec3(.05,.52-.08*mod(float(i),2.),.02),.015),2.);return r;',
  news:
    'vec2 r=vec2(box3(p,vec3(.94,1.08,.08),.06),1.);r=pick(r,box3(p-vec3(0.,.72,.10),vec3(.70,.14,.04),.03),2.);r=pick(r,box3(p-vec3(-.36,.14,.10),vec3(.36,.30,.04),.03),2.);for(int i=0;i<3;i++)r=pick(r,box3(p-vec3(.42,.36-float(i)*.22,.10),vec3(.28,.045,.025),.02),3.);for(int i=0;i<3;i++)r=pick(r,box3(p-vec3(0.,-.40-float(i)*.22,.10),vec3(.72,.045,.025),.02),3.);return r;',
  scarecrow:
    'vec2 r=vec2(cap3(p,vec3(0.,-1.14,0.),vec3(0.,.30,0.),.08),3.);r=pick(r,cap3(p,vec3(-.96,.08,0.),vec3(.96,.08,0.),.08),3.);r=pick(r,box3(p-vec3(0.,-.18,.04),vec3(.40,.42,.20),.16),2.);r=pick(r,length(p-vec3(0.,.56,.04))-.34,1.);vec3 e=p;e.x=abs(e.x);r=pick(r,length(e-vec3(.12,.58,.37))-.055,4.);r=pick(r,cyl(p-vec3(0.,.84,0.),.54,.06,.04),2.);r=pick(r,cone3(p,vec3(0.,.86,0.),vec3(0.,1.26,0.),.34,.14),2.);r=pick(r,cone3(e,vec3(.92,.08,0.),vec3(1.14,-.28,0.),.08,.01),5.);return pick(r,cone3(e,vec3(.92,.08,0.),vec3(1.22,-.04,0.),.08,.01),5.);',
  hopae:
    'p.xy*=rot(-.22);float d=box3(p-vec3(0.,-.16,0.),vec3(.46,.90,.13),.30);vec2 r=vec2(max(d,.12-length(p.xy-vec2(0.,.50))),2.);r=pick(r,ring3(p-vec3(0.,.86,0.),.24,.05),3.);r=pick(r,cap3(p,vec3(0.,.62,.02),vec3(0.,.56,.02),.05),3.);for(int i=0;i<3;i++)r=pick(r,box3(p-vec3(0.,.14-float(i)*.32,.14),vec3(.17,.09,.03),.02),1.);return r;',
  mapae:
    'vec2 r=vec2(disc3(p-vec3(0.,-.12,0.),.94,.18,.09),2.);r=pick(r,ring3(p-vec3(0.,-.12,.18),.72,.055),1.);r=pick(r,ring3(p-vec3(0.,.98,0.),.20,.08),3.);r=pick(r,box3(p-vec3(-.02,-.18,.22),vec3(.34,.15,.06),.10),1.);r=pick(r,cap3(p,vec3(.24,-.10,.22),vec3(.44,.24,.22),.09),1.);r=pick(r,cap3(p,vec3(.44,.24,.22),vec3(.60,.14,.22),.07),1.);for(int i=0;i<4;i++){float x=-.28+float(i)*.17;r=pick(r,cap3(p,vec3(x,-.30,.22),vec3(x+(i<2?-.08:.06),-.56,.22),.045),1.);}return pick(r,cap3(p,vec3(-.34,-.12,.22),vec3(-.52,-.30,.22),.04),1.);',
  sack:
    'float b=box3(p-vec3(0.,-.46,0.),vec3(.96,.66,.46),.44);b=smin(b,length((p-vec3(0.,-.10,0.))*vec3(1.,1.3,1.4))-.70,.24);vec2 r=vec2(b*.85,2.);r=pick(r,cone3(p,vec3(0.,.34,0.),vec3(0.,.60,0.),.34,.22),2.);r=pick(r,cap3(p,vec3(-.26,.62,0.),vec3(.26,.62,0.),.085),3.);r=pick(r,prism(p,vec2(-.20,.64),vec2(-.62,1.02),vec2(.02,.88),.12),2.);r=pick(r,prism(p,vec2(.20,.64),vec2(.62,.98),vec2(-.02,.92),.10),2.);r=pick(r,cap3(p,vec3(.20,.60,.20),vec3(.56,.28,.46),.045),3.);return pick(r,disc3(p-vec3(-.08,-.42,.50),.30,.05,.03),1.);',
};
