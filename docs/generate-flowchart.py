"""Regenerate the StudyPilot flowchart. PNG output requires Pillow."""
from pathlib import Path
from xml.sax.saxutils import escape
import math
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
W, H, SCALE = 1200, 1070, 2
im = Image.new("RGB", (W * SCALE, H * SCALE), "#f3f6fb")
draw = ImageDraw.Draw(im)
svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-labelledby="title desc">',
       '<title id="title">StudyPilot application flow</title>',
       '<desc id="desc">Sign in to navigate study, assistant and classroom features. Server functions and the cloud database support these features. A separate row shows the planner process.</desc>']

def box(x, y, w, h, fill, stroke="none", radius=15):
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}" stroke="{stroke}"/>')
    draw.rounded_rectangle((x*SCALE,y*SCALE,(x+w)*SCALE,(y+h)*SCALE),radius*SCALE,fill=fill,outline=None if stroke=="none" else stroke,width=SCALE)

def label(x, y, value, size=18, color="#17243a", bold=False):
    weight = "700" if bold else "400"
    svg.append(f'<text x="{x}" y="{y}" font-family="Arial, sans-serif" font-size="{size}" font-weight="{weight}" fill="{color}">{escape(value)}</text>')
    font_path = "/System/Library/Fonts/Supplemental/Arial" + (" Bold" if bold else "") + ".ttf"
    try:
        font = ImageFont.truetype(font_path, size*SCALE)
    except OSError:
        font = ImageFont.truetype("DejaVuSans.ttf", size*SCALE)
    draw.text((x*SCALE,y*SCALE),value,font=font,fill=color,anchor="ls")

def line(points, arrow=True, color="#63748c"):
    coords = " ".join(f"{x},{y}" for x,y in points)
    svg.append(f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>')
    draw.line([(x*SCALE,y*SCALE) for x,y in points],fill=color,width=round(2.5*SCALE),joint="curve")
    if arrow:
        (x0,y0),(x,y)=points[-2:]
        a=math.atan2(y-y0,x-x0)
        triangle=[(x,y),(x-10*math.cos(a)-5*math.sin(a),y-10*math.sin(a)+5*math.cos(a)),(x-10*math.cos(a)+5*math.sin(a),y-10*math.sin(a)-5*math.cos(a))]
        svg.append('<polygon points="'+' '.join(f'{u:.1f},{v:.1f}' for u,v in triangle)+f'" fill="{color}"/>')
        draw.polygon([(u*SCALE,v*SCALE) for u,v in triangle],fill=color)

box(0,0,W,H,"#f3f6fb",radius=0)
box(36,28,1128,80,"#17243a",radius=18)
label(60,67,"StudyPilot",30,"#ffffff",True)
label(60,92,"Application flow  /  Project overview",16,"#b7cbe1")
box(442,135,316,65,"#ffffff","#a7b7cb")
label(474,163,"Sign in or sign up",20,bold=True)
label(474,186,"Email / password or Google",15,"#53647a")
line([(600,200),(600,235)])
box(392,235,416,69,"#e0ebfb","#9cb6df")
label(425,264,"App navigation",21,bold=True)
label(425,287,"Dashboard, pages and settings",16,"#435774")
line([(600,304),(600,340)],False)
line([(210,340),(990,340)],False)
for x in (210,600,990): line([(x,340),(x,373)])

panels=[
 (42,"#e3f4ef","#9bcabb","#146b58","Study planning",["Subjects and topics","Mid / End exams","AI Planner and schedule","Progress and study settings"]),
 (432,"#e5edff","#a5b9e4","#345ca4","Study assistant",["Text and live voice","Saved conversations","Pinned threads","Resume or start a chat"]),
 (822,"#fff0db","#dfb877","#875411","Classroom",["Attendance and assignments","Notes and resources","Room / equipment bookings","Teacher and student views"]),
]
for x,fill,stroke,accent,title,items in panels:
    box(x,373,336,249,fill,stroke)
    label(x+22,409,title,23,accent,True)
    for i,item in enumerate(items):
        label(x+22,452+35*i,"•  "+item,17)
    line([(x+168,622),(x+168,665)],False)
line([(210,665),(990,665)],False)
line([(380,665),(380,718)])
line([(820,665),(820,718)])
box(132,718,496,92,"#ffffff","#a7b7cb")
label(155,752,"Lovable Cloud database",21,bold=True)
label(155,781,"Profiles, study, classroom and chat records",16,"#53647a")
box(654,718,414,92,"#ffffff","#a7b7cb")
label(677,752,"Server functions and AI",21,bold=True)
label(677,781,"Planning, coaching and chat responses",16,"#53647a")
label(42,862,"Planner process",23,bold=True)
label(42,888,"When a student requests a plan",16,"#53647a")
steps=[("1  Read inputs","Subjects, exams, hours"),("2  Draft plan","AI suggestions"),("3  Validate","14 days, priorities, limits"),("4  Save","Replace upcoming plans")]
for i,(title,detail) in enumerate(steps):
    x=42+i*291
    box(x,911,243,99,"#ffffff","#a7b7cb")
    label(x+15,949,title,19,"#345ca4",True)
    label(x+15,980,detail,14,"#53647a")
    if i<3: line([(x+243,960),(x+291,960)])
label(42,1045,"StudyPilot  •  Code and data overview",14,"#53647a")
svg.append("</svg>")
(OUT/"studypilot-flowchart.svg").write_text("\n".join(svg),encoding="utf-8")
im.save(OUT/"studypilot-flowchart.png",optimize=True)
