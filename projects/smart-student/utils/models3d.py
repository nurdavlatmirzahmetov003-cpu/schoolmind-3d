"""Small, shaded 3D meshes rendered with Tk Canvas, without a GPU dependency."""

import math
import tkinter as tk


class StudyModels3D(tk.Canvas):
    def __init__(self, master, **kwargs):
        super().__init__(master, width=300, height=226, bg="#181D42",
                         highlightthickness=0, bd=0, **kwargs)
        self.yaw, self.pitch, self.phase = -.35, .24, 0.0
        self.running, self.job, self.drag = True, None, None
        self.faces = []
        self._build()
        self.bind("<Configure>", lambda _e: self.draw())
        self.bind("<ButtonPress-1>", self._press)
        self.bind("<B1-Motion>", self._move)
        self.bind("<ButtonRelease-1>", lambda _e: setattr(self, "drag", None))
        self.bind("<Map>", lambda _e: self._schedule())
        self.bind("<Unmap>", lambda _e: self._cancel())
        self._schedule()

    def _box(self, x, y, z, w, h, d, color, turn=0):
        vertices = []
        for a, b, c in ((-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
                        (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)):
            a, b, c = a*w/2, b*h/2, c*d/2
            vertices.append((x+a*math.cos(turn)-c*math.sin(turn), y+b,
                             z+a*math.sin(turn)+c*math.cos(turn)))
        for face in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)):
            self.faces.append(([vertices[i] for i in face], color))

    def _build(self):
        # Floating books, real cuboid covers and page blocks.
        for i, color in enumerate(("#6757D9", "#28C5B4", "#F5B96C")):
            y, turn = .72 - i * .30, (-.16, .12, -.25)[i]
            self._box(-.85, y, 0, 1.25, .22, .9, "#E8E9FA", turn)
            self._box(-.85, y-.14, 0, 1.37, .06, .98, color, turn)
            self._box(-.85, y+.14, 0, 1.37, .06, .98, color, turn)
        # Graduation cap and tassel.
        self._box(.9, -.1, 0, .67, .45, .67, "#7464E4", .1)
        self._box(.9, -.39, 0, 1.38, .10, 1.38, "#9689FC", .1)
        self._box(1.48, -.04, -.1, .045, .7, .045, "#FFD57C")
        self._box(1.48, .34, -.1, .13, .24, .13, "#FFD57C")
        # A sphere of quads, with light computed from each transformed face.
        center, radius = (.0, -1.05, .08), .36
        for i in range(8):
            for j in range(14):
                vertices = []
                for a, b in ((i,j),(i+1,j),(i+1,j+1),(i,j+1)):
                    lat, lon = math.pi * a / 8, 2 * math.pi * b / 14
                    vertices.append((center[0]+radius*math.sin(lat)*math.cos(lon),
                                     center[1]+radius*math.cos(lat),
                                     center[2]+radius*math.sin(lat)*math.sin(lon)))
                self.faces.append((vertices, "#60DCD6"))

    def _rotate(self, point):
        x, y, z = point
        x, z = x*math.cos(self.yaw)+z*math.sin(self.yaw), -x*math.sin(self.yaw)+z*math.cos(self.yaw)
        y, z = y*math.cos(self.pitch)-z*math.sin(self.pitch), y*math.sin(self.pitch)+z*math.cos(self.pitch)
        return x, y, z

    def draw(self):
        if not self.winfo_exists():
            return
        self.delete("scene")
        width, height = self.winfo_width(), self.winfo_height()
        scale = min(width / 4.5, height / 3.6)
        cy = height * .54 + math.sin(self.phase) * 4
        self.create_oval(width*.14, height*.83, width*.88, height*.95,
                         fill="#10142E", outline="", tags="scene")
        self.create_oval(width*.1, height*.17, width*.9, height*.80,
                         outline="#313963", width=1, tags="scene")
        faces = []
        for points, color in self.faces:
            transformed = [self._rotate(p) for p in points]
            faces.append((sum(p[2] for p in transformed) / len(points), transformed, color))
        for _, points, color in sorted(faces, reverse=True, key=lambda face: face[0]):
            a, b, c = points[:3]
            u, v = [b[k]-a[k] for k in range(3)], [c[k]-a[k] for k in range(3)]
            normal = (u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0])
            length = math.sqrt(sum(n*n for n in normal)) or 1
            light = .65 + .3 * abs(sum(normal[k]*(-.35,-.6,-.72)[k] for k in range(3))/length)
            rgb = [min(255, int(int(color[k:k+2], 16)*light)) for k in (1,3,5)]
            shade = "#%02x%02x%02x" % tuple(rgb)
            flat = []
            for x, y, z in points:
                perspective = 5 / (5 + z)
                flat.extend((width/2+x*scale*perspective, cy+y*scale*perspective))
            self.create_polygon(*flat, fill=shade, outline=shade, tags="scene")
        for i in range(5):
            a = self.phase*.5 + i*1.26
            x, y = width/2+math.cos(a)*width*.37, cy+math.sin(a)*height*.32
            r = 2 if i % 2 else 3
            self.create_oval(x-r,y-r,x+r,y+r, fill="#A99EF8", outline="", tags="scene")

    def _press(self, event):
        self.drag = event.x, event.y

    def _move(self, event):
        if self.drag:
            self.yaw += (event.x-self.drag[0]) * .012
            self.pitch = max(-.8, min(.8, self.pitch+(event.y-self.drag[1])*.01))
            self.drag = event.x, event.y
            self.draw()

    def toggle(self):
        self.running = not self.running
        if self.running:
            self._schedule()
        else:
            self._cancel()
        return self.running

    def _schedule(self):
        if self.running and self.job is None and self.winfo_exists():
            self.job = self.after(65, self._tick)

    def _tick(self):
        self.job = None
        if self.running and self.winfo_exists():
            if self.winfo_ismapped():
                if self.drag is None:
                    self.yaw += .005
                self.phase += .04
                self.draw()
            self._schedule()

    def _cancel(self):
        if self.job is not None:
            self.after_cancel(self.job)
            self.job = None

    def destroy(self):
        self._cancel()
        super().destroy()
