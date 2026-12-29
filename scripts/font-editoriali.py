# Genera i sottoinsiemi dei font editoriali (Fraunces, Noto Serif SC, Liu Jian Mao Cao) in public/fonts; richiede fonttools e brotli.
"""Uso: python3 scripts/font-editoriali.py <cartella con i TTF di Google Fonts>

I TTF sorgente (licenza OFL) vengono da github.com/google/fonts:
  ofl/fraunces/Fraunces[SOFT,WONK,opsz,wght].ttf e Fraunces-Italic[...].ttf
  ofl/notoserifsc/NotoSerifSC[wght].ttf
  ofl/liujianmaocao/LiuJianMaoCao-Regular.ttf
I caratteri cinesi sono solo quelli usati come elementi grafici (sigilli, riquadri, ornamenti):
aggiungere qui un carattere prima di usarlo in un sigillo o in un ornamento.
"""
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SRC = Path(sys.argv[1])


def find(part: str) -> Path:
    """Primo TTF della cartella il cui nome contiene il testo (senza glob: i nomi hanno parentesi quadre)."""
    return next(p for p in sorted(SRC.iterdir()) if part in p.name and p.suffix == '.ttf')

OUT = Path(__file__).resolve().parent.parent / 'public' / 'fonts'

# Sigilli, riquadri e annotazioni (Noto Serif SC, forme semplificate).
SERIF_ZH = (
    '汉字复习新写今日晚上好早中午下拼开始练读书记统计设置档案草稿词库听说写音调'
    '句语法学文永心次一二三四五六七八九十壹贰叁肆伍陆柒捌玖拾月年天周连续完成'
    '忆认识回听拼音空填产出画库进度存备份关于数据外观声音手势规则高级智能类别深'
    '总固补对忘跳全部收藏标签级别本昨明'
    '信卡可同应来步源片版理用盘管色许证键'
    '待打笔例录看过答常额阅时间'
    '体比误区核已逻辑序虚量级'
    '商周秦汉隋唐宋元明清朝代分积战课对话勤功力'
)
# Ornamenti in corsivo erbaceo: solo caratteri il cui glifo resta la forma semplificata (verificati a vista).
CAO_ZH = '学字文书永心记'
LATIN = ''.join(chr(c) for c in range(0x20, 0x7F)) + 'àèéìòóùÀÈÉÌÒÙ«»–—‘’“”…·•→←↑↓×'
# Pinyin in Fraunces: nomi delle dinastie e titoli.
PINYIN = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈŌÓǑÒ'


def save(font: TTFont, name: str, text: str) -> None:
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    sub = subset.Subsetter(opts)
    sub.populate(text=text)
    sub.subset(font)
    font.flavor = 'woff2'
    font.save(OUT / name)
    print(name, (OUT / name).stat().st_size // 1024, 'KB')


for src, out in [
    ('Fraunces[SOFT,WONK,opsz,wght].ttf', 'fraunces-wght.woff2'),
    ('Fraunces-Italic[SOFT,WONK,opsz,wght].ttf', 'fraunces-italic-wght.woff2'),
]:
    f = instancer.instantiateVariableFont(
        TTFont(find(src)), {'SOFT': 0, 'WONK': 0, 'opsz': 72, 'wght': (400, 900)}
    )
    save(f, out, LATIN + PINYIN)

# Noto Serif SC: prima il sottoinsieme (il font intero è grande), poi l'intervallo di pesi.
f = TTFont(find('NotoSerifSC'), lazy=False)
pre = subset.Subsetter(subset.Options())
pre.populate(text=SERIF_ZH + LATIN)
pre.subset(f)
f = instancer.instantiateVariableFont(f, {'wght': (600, 900)})
save(f, 'noto-serif-sc-editoriale.woff2', SERIF_ZH + LATIN)
save(TTFont(find('LiuJianMaoCao')), 'liu-jian-mao-cao-ornamenti.woff2', CAO_ZH)

# Zhi Mang Xing (corsivo da pennello, sempre semplificato): solo le parole decorative delle Statistiche.
BRUSH_TS = Path(__file__).resolve().parent.parent / 'src/features/stats/statsZh.ts'
BRUSH_ZH = ''.join(
    sorted({c for c in BRUSH_TS.read_text(encoding='utf-8') if '\u4e00' <= c <= '\u9fff'})
)
save(TTFont(find('ZhiMangXing')), 'zhi-mang-xing-titoli.woff2', BRUSH_ZH)
