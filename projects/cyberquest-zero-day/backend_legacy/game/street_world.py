"""Resolution-independent walking, interaction and optional signal hunt."""
import math

WIDTH,HEIGHT=4500,1000
PORTALS=(260,930,1600,2270,2940,3610,4240)
CLUES=(
    'Екі желінің атауы ұқсас. Сертификаттары бірдей емес.',
    'Хабардың уақыты мен түпнұсқа хэшін салыстыр.',
    'Әкімші де сенен құпиясөз немесе MFA кодын сұрамайды.',
    'Бүлінген резерв қаланы қайта бұзуы мүмкін.',
    'Ең аз рұқсат. Әр сессияны қайта тексер.',
    'Шифрлау кілті құпия файлмен бірге жатпасын.',
    'Алдымен оқшаула. Дәлелді сақта. Содан кейін қалпына келтір.')


class StreetModel:
    def __init__(self,state=None):
        state=state or {}
        self.x=max(50,min(WIDTH-50,float(state.get('x',420))))
        self.y=max(720,min(825,float(state.get('y',790))))
        self.signals={i for i in state.get('signals',[]) if type(i) is int and 0<=i<7}
        self.cat=[self.x-88,self.y-8]
        self.target=None
        self.facing=1
        self.walking=False
        self.elapsed=0

    def update(self,dt,keys):
        dt=max(0,min(.08,dt))
        self.elapsed+=dt
        dx=float('d' in keys or 'right' in keys)-float('a' in keys or 'left' in keys)
        dy=float('s' in keys or 'down' in keys)-float('w' in keys or 'up' in keys)
        if dx or dy:self.target=None
        speed=620 if 'shift_l' in keys or 'shift_r' in keys else 340
        if not (dx or dy) and self.target:
            tx,ty=self.target
            dx,dy=tx-self.x,ty-self.y
            if math.hypot(dx,dy)<=speed*dt:
                self.x,self.y=tx,ty
                self.target=None
                dx=dy=0
        norm=math.hypot(dx,dy)
        old=(self.x,self.y)
        if norm:
            self.x=max(50,min(WIDTH-50,self.x+dx/norm*speed*dt))
            self.y=max(720,min(825,self.y+dy/norm*speed*dt))
        self.walking=math.hypot(self.x-old[0],self.y-old[1])>.02
        if self.x!=old[0]:self.facing=1 if self.x>old[0] else -1
        follow=min(1,dt*4)
        self.cat[0]+=(self.x-85*self.facing-self.cat[0])*follow
        self.cat[1]+=(self.y-18-self.cat[1])*follow

    def walk_to(self,x,y=770):
        self.target=(max(50,min(WIDTH-50,x)),max(720,min(825,y)))

    def near_portal(self):
        index=min(range(7),key=lambda i:abs(self.x-PORTALS[i]))
        return index if math.hypot(self.x-PORTALS[index],self.y-755)<135 else None

    def signal_position(self,index):
        return PORTALS[index]+115+25*math.sin(self.elapsed*1.3+index),795

    def scan(self):
        for i in range(7):
            if i not in self.signals:
                x,y=self.signal_position(i)
                if math.hypot(x-self.x,y-self.y)<145:
                    self.signals.add(i)
                    return i
        return None

    def snapshot(self):
        return {'x':round(self.x,2),'y':round(self.y,2),'signals':sorted(self.signals)}
