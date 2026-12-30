# Делает отдельную программу для каждого приложения: python3 gen.py
import os
H=os.path.dirname(os.path.abspath(__file__)); s=open(H+'/app.py').read()
for app,cmd,title in (('jasmin','jasmin','Магазин «Жасмин»'),('bot','sitebot','Бот контроля сайтов'),('zharnama','zharnama','ShielyZharnama'),('scanner','scanner','Scanner Product')):
    t=s.replace('%APP%',app).replace('%CMD%',cmd).replace('%TITLE%',title); compile(t,cmd,'exec'); open(f'{H}/{cmd}.py','w').write(t)
