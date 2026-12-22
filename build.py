# يجمع الصفحة من src/ و Code.gs في index.html واحد
import pathlib
d=pathlib.Path(__file__).parent; r=lambda p:(d/p).read_text('utf8')
h=r('src/page.html')
for k,p in (('/*CODE*/','Code.gs'),('/*SHIM*/','src/shim.js'),('/*APP*/','src/app.js')):
    t=r(p); assert '</script' not in t.lower(), p; assert h.count(k)==1; h=h.replace(k,t)
(d/'index.html').write_text(h,'utf8'); print(len(h))
