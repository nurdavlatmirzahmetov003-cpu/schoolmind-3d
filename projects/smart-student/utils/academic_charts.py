"""The same Matplotlib figures are used in CustomTkinter and weekly PDF reports."""

import io
import inspect
import textwrap

import matplotlib
import numpy as np
from matplotlib.figure import Figure
from matplotlib.patches import Patch

GRADE_CHARTS = {
    "distribution": "1 · Үлгерім үлесі",
    "trend": "2 · Бағаның өсуі мен төмендеуі",
    "histogram": "3 · Бағалардың жиілік таралуы",
    "boxplot": "4 · Пәндер бойынша шашырау",
    "heatmap": "5 · Пән × күн жылу картасы",
}
TASK_CHARTS = {"task_subjects": "Пәндер бойынша тапсырма саны",
               "task_status": "Тапсырмалардың күйлері",
               "task_dynamics": "Соңғы 7 күндегі орындалу динамикасы"}
CHART_NOTES = {
    "distribution": "Пайыз тек таңдалған аптада қойылған бағалар санынан есептеледі. Шектер: 90 / 75 / 50 балл.",
    "trend": "Сызық — күндік орташа балл; баған — алдыңғы бағаланған күннен өзгеріс, баллмен. Бос күн нөл болып есептелмейді.",
    "histogram": "Әр аралықтағы бағалар саны. Орташа мән мен медиана тік сызықтармен белгіленген.",
    "boxplot": "Қорап — 25–75 процентиль, ортадағы сызық — медиана. Мұрттар 1.5 IQR шегіне дейін; нүктелер — жеке бағалар.",
    "heatmap": "Ұяшық — пәннің сол күнгі орташа бағасы. Сұр ұяшықта баға жоқ; ол нөл емес.",
    "task_subjects": "Барлық тапсырмалардың пәндер бойынша саны. Таңдалған пән сүзгісі қолданылады.",
    "task_status": "Орындалған, мерзімі өтпеген орындалмаған және мерзімі өткен тапсырмалар — бөлек үш топ.",
    "task_dynamics": "Нақты completed_at күнімен соңғы жеті күнде орындалған тапсырмалар. Күні белгісіз тапсырмаға күн ойдан қойылмайды.",
}
COLORS = ["#23A788", "#6D62D9", "#E8AB48", "#E26677"]


def _short(value, width=25):
    return "\n".join(textwrap.wrap(value, width=width)[:3])


def create_figure(snapshot, kind, dark=False, size=(8, 4.6)):
    with matplotlib.rc_context({"font.family": ["Arial", "DejaVu Sans"], "font.size": 9,
                                "axes.unicode_minus": False}):
        bg, fg, muted = ("#161D32", "#EEF0F8", "#98A1BC") if dark else ("#FFFFFF", "#26314C", "#6A7090")
        fig = Figure(figsize=size, dpi=110, facecolor=bg)
        ax = fig.add_subplot(111)
        ax.set_facecolor(bg)
        fig.subplots_adjust(left=.12, right=.94, bottom=.18, top=.84)
        fig.suptitle((GRADE_CHARTS | TASK_CHARTS)[kind], fontsize=13, fontweight="bold", color=fg, y=.97)
        grades, stats = snapshot["grades"], snapshot["task_summary"]
        if kind in GRADE_CHARTS and not grades:
            ax.text(.5,.5,"Бұл аптада баға жоқ\nБасқа аптаны таңдаңыз немесе мұғалім бағасын күтіңіз.",
                    ha="center",va="center",transform=ax.transAxes,color=muted,fontsize=12)
            ax.set_axis_off()
            return fig
        values = [g["score"] for g in grades]
        if kind == "distribution":
            labels = ["Үздік", "Жақсы", "Қанағаттанарлық", "Төмен"]
            pairs = [(i,n) for i,n in enumerate(snapshot["categories"]) if n]
            ax.pie([n for _,n in pairs], colors=[COLORS[i] for i,_ in pairs], startangle=90,
                   autopct=lambda p:f"{p:.1f}%", pctdistance=.78,
                   textprops={"color": "white", "weight": "bold", "fontsize": 10},
                   wedgeprops={"width": .38, "edgecolor": bg, "linewidth": 3})
            ax.text(0, .06, str(len(grades)), ha="center",va="center",fontsize=29,color=fg,fontweight="bold")
            ax.text(0,-.22,"баға",ha="center",color=muted)
            ax.legend(handles=[Patch(facecolor=COLORS[i],label=f"{labels[i]} · {n} ({n/len(grades)*100:.1f}%)")
                               for i,n in enumerate(snapshot["categories"])],
                       loc="lower center",bbox_to_anchor=(.5,-.18),ncol=2,frameon=False,labelcolor=fg)
        elif kind == "trend":
            x = np.arange(7)
            means = [np.nan if d["mean"] is None else d["mean"] for d in snapshot["daily"]]
            ax.plot(x,means,"o-",color="#8C78EB",linewidth=2.6,label="Күндік орташа")
            ax.set_ylim(0,105)
            ax.set_ylabel("Орташа балл",color=muted)
            other = ax.twinx()
            changes = [np.nan if d["change"] is None else d["change"] for d in snapshot["daily"]]
            other.bar(x, changes, color=[COLORS[0] if np.isnan(v) or v >= 0 else COLORS[3] for v in changes],
                      alpha=.32,width=.5,label="Өзгеріс (балл)")
            bound = max(10,max((abs(v) for v in changes if not np.isnan(v)),default=0)*1.35)
            other.set_ylim(-bound,bound)
            other.axhline(0,color=muted,linewidth=.6,alpha=.4)
            other.set_ylabel("Өзгеріс, балл",color=muted)
            other.tick_params(colors=muted)
            for i,v in enumerate(changes):
                if not np.isnan(v):
                    other.annotate(f"{v:+.1f}",(i,v),xytext=(0,5 if v>=0 else -13),
                                   textcoords="offset points",ha="center",color=fg,fontsize=8)
            ax.set_xticks(x,[d["date"][8:10]+"."+d["date"][5:7] for d in snapshot["daily"]])
            ax.legend(loc="upper left",frameon=False,labelcolor=fg)
            other.legend(loc="lower left",frameon=False,labelcolor=fg)
        elif kind == "histogram":
            ax.hist(values,bins=[0,10,20,30,40,50,60,70,80,90,100.001],color="#8B7AE8",edgecolor=bg)
            ax.axvline(snapshot["summary"]["mean"],color=COLORS[0],linewidth=2,label="Орташа")
            ax.axvline(snapshot["summary"]["median"],color=COLORS[2],linewidth=2,linestyle="--",label="Медиана")
            ax.set_xlim(0,100)
            ax.set_xlabel("Балл",color=muted)
            ax.set_ylabel("Бағалар саны",color=muted)
            ax.yaxis.get_major_locator().set_params(integer=True)
            ax.legend(frameon=False,labelcolor=fg)
        elif kind == "boxplot":
            subjects = sorted(snapshot["subject_means"])
            data = [[g["score"] for g in grades if g["subject"]==s] for s in subjects]
            orientation = {"orientation":"horizontal"} if "orientation" in inspect.signature(ax.boxplot).parameters else {"vert":False}
            ax.boxplot(data,**orientation,patch_artist=True,widths=.5,showfliers=False,
                              medianprops={"color":"#F2AF4A","linewidth":2},
                              boxprops={"facecolor":"#8C7BE8","alpha":.6},
                              whiskerprops={"color":muted},capprops={"color":muted})
            for i, vals in enumerate(data):
                ax.scatter(vals,[i+1]*len(vals),s=18,color=COLORS[0],alpha=.75,zorder=3)
            ax.set_yticks(range(1,len(subjects)+1),[_short(s,28) for s in subjects],fontsize=8)
            ax.set_xlim(0,105)
            ax.set_xlabel("Балл",color=muted)
            fig.subplots_adjust(left=.39,bottom=.14)
        elif kind == "heatmap":
            subjects = sorted(snapshot["subject_means"])
            matrix = np.full((len(subjects),7),np.nan)
            for i,s in enumerate(subjects):
                for j,day in enumerate(snapshot["daily"]):
                    vals = [g["score"] for g in grades if g["subject"]==s and g["assessed_on"]==day["date"]]
                    if vals:
                        matrix[i,j] = np.mean(vals)
            cmap = matplotlib.colormaps["YlGnBu"].copy()
            cmap.set_bad("#343D55" if dark else "#EDF0F5")
            im = ax.imshow(np.ma.masked_invalid(matrix),cmap=cmap,vmin=0,vmax=100,aspect="auto")
            ax.set_yticks(range(len(subjects)),[_short(s,28) for s in subjects],fontsize=8)
            ax.set_xticks(range(7),[d["date"][8:10]+"."+d["date"][5:7] for d in snapshot["daily"]],fontsize=8)
            for i in range(len(subjects)):
                for j in range(7):
                    v = matrix[i,j]
                    ax.text(j,i,"—" if np.isnan(v) else f"{v:.0f}",ha="center",va="center",
                            color=muted if np.isnan(v) else ("white" if v>65 else "#26314C"),fontsize=8)
            fig.colorbar(im,ax=ax,pad=.025).ax.tick_params(colors=muted,labelsize=8)
            fig.subplots_adjust(left=.39,bottom=.16)
        elif kind == "task_subjects":
            names = list(stats["by_subject"])
            counts = list(stats["by_subject"].values())
            if names:
                bars = ax.barh(range(len(names)),counts,color="#8C7BE8",height=.6)
                ax.set_yticks(range(len(names)),[_short(s,28) for s in names],fontsize=8)
                ax.bar_label(bars,padding=4,color=fg,fontsize=9)
                ax.set_xlim(0,max(counts)*1.2)
                ax.set_xlabel("Тапсырма саны",color=muted)
                ax.xaxis.get_major_locator().set_params(integer=True)
                fig.subplots_adjust(left=.39,bottom=.15)
            else:
                ax.text(.5,.5,"Тапсырмалар жоқ",transform=ax.transAxes,ha="center",color=muted)
        elif kind == "task_status":
            counts = [stats[k] for k in ("completed","pending","overdue")]
            pairs = [(i,n) for i,n in enumerate(counts) if n]
            if pairs:
                labels = ["Орындалған", "Қалған (мерзімі өтпеген)", "Мерзімі өткен"]
                ax.pie([n for _,n in pairs],colors=[COLORS[i] for i,_ in pairs],startangle=90,
                       autopct="%1.1f%%",textprops={"color":"white","weight":"bold"},
                       wedgeprops={"edgecolor":bg,"linewidth":2})
                ax.legend(handles=[Patch(facecolor=COLORS[i],label=f"{labels[i]}: {n}") for i,n in enumerate(counts)],loc="lower center",
                          bbox_to_anchor=(.5,-.15),frameon=False,labelcolor=fg)
            else:
                ax.text(.5,.5,"Тапсырмалар жоқ",transform=ax.transAxes,ha="center",color=muted)
        elif kind == "task_dynamics":
            counts = [n for _,n in stats["last_seven"]]
            ax.plot(range(7),counts,"o-",color=COLORS[0],linewidth=2.5)
            ax.fill_between(range(7),counts,color=COLORS[0],alpha=.12)
            ax.set_xticks(range(7),[d[8:10]+"."+d[5:7] for d,_ in stats["last_seven"]])
            ax.set_ylim(0,max(1,max(counts,default=0))*1.2)
            ax.set_ylabel("Орындалған тапсырмалар",color=muted)
            ax.yaxis.get_major_locator().set_params(integer=True)
        for spine in ax.spines.values():
            spine.set_color("#48516B" if dark else "#E2E6EF")
        ax.tick_params(colors=muted)
        if kind not in ("distribution","task_status","heatmap"):
            ax.grid(axis="x" if kind in ("boxplot","task_subjects") else "y",alpha=.12)
        return fig


def figure_png(snapshot, kind):
    from matplotlib.backends.backend_agg import FigureCanvasAgg
    fig = create_figure(snapshot,kind,size=(8,4.3))
    stream = io.BytesIO()
    FigureCanvasAgg(fig).print_png(stream)
    fig.clear()
    stream.seek(0)
    return stream
