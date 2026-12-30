#!/usr/bin/python3
"""Магазин «Жасмин» на домашнем сервере (Ubuntu + Tailscale). Приложение работает отдельно от других:
своя база данных, своя программа, свой пользователь системы, свои фото, свои копии, свой адрес.

  sudo jasmin install           поставить приложение и перенести данные из Supabase
  sudo jasmin status            адрес и состояние
  sudo jasmin sync              взять свежие данные из Supabase ещё раз (до переключения)
  sudo jasmin live              взять последние данные и открыть приложение для всех
  sudo jasmin update            взять новую версию сейчас
  sudo jasmin stop              остановить
  sudo jasmin start             запустить
  sudo jasmin backup            сделать копию сейчас
  sudo jasmin backups           список копий
  sudo jasmin restore           вернуть данные из последней копии
  sudo jasmin remove            убрать приложение, данные и копии остаются

Пароль базы Supabase вводится только на этом ноутбуке. Программа не хранит его. Из Supabase программа только читает.
Другие приложения и сайты сервера программа не меняет.
"""
import builtins, datetime, getpass, hashlib, io, json, os, pwd, re, secrets, shutil, signal, socket, subprocess, sys, tarfile, time, urllib.error, urllib.parse, urllib.request

GH = 'https://codeload.github.com/woodlasercutshop/%s/tar.gz/refs/heads/%s'
# Проекты Supabase, из которых идут данные: номер проекта, область, название.
FROM = {'shop': ('diolhyjjjkvzlnxosvpb', 'eu-central-1', 'Jasmine (раньше Server Shop)'), 'zharnama': ('jihfextktdulgfgunzbz', 'eu-central-1', 'ShielyZharnama')}
HOST = 'https://%s.supabase.co'
TLS = 'verify-ca'                       # программа соединяется с базой только при верном сертификате Supabase
CA = '''-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----
'''
PORT, KEEP = 10000, 30
STORE = ('settings', 'users', 'sessions', 'devices', 'requests', 'categories', 'products', 'promos', 'orders', 'reviews', 'notifications', 'push_subs', 'chats', 'messages', 'kaspi')
# tables: сначала таблицы, на которые ссылаются другие. sig: подпись устройства базы Supabase, для которой проверен перенос.
# public: функции этого магазина в общей схеме public. home: хранилище GitHub с программой сервера.
APPS = {
    'jasmin': {'title': '«Жасмин»', 'cmd': 'jasmin', 'home': ('OtbasyDukeni', 'home-server'), 'path': '/Jasmin', 'repo': 'OtbasyDukeni', 'sub': 'public/', 'guard': 'protect.js',
        'config': "window.OD_CONFIG = { SUPABASE_URL: '@URL@', SUPABASE_ANON_KEY: 'home' };", 'src': 'shop', 'schemas': ('public',), 'public': None, 'sig': '26206875710381159ab4e0027f40af93',
        'tables': ['auth.users', 'auth.tokens'] + ['public.' + t for t in ('profiles', 'reg_requests', 'products', 'promos', 'reviews', 'client_ads', 'orders', 'debtors', 'settings', 'sales_archive', 'client_book', 'push_config', 'push_subs')],
        'push': 'public.push_subs', 'buckets': ('photos',), 'count': (('Товаров', 'public.products'), ('Заказов', 'public.orders')), 'probe': ('/rest/v1/products?select=id&limit=1', None, b'[')},
    'bot': {'title': 'Бот контроля сайтов', 'cmd': 'sitebot', 'home': ('ScannerProduct', 'home-server'), 'path': '/bot', 'repo': None, 'src': 'shop', 'schemas': ('bot',), 'public': ('botsvc',), 'sig': 'ddad11625b191e8e72e9174d6ded0f4b',
        'tables': ['bot.' + t for t in ('settings', 'sites', 'staff', 'people', 'channels', 'problems', 'queue', 'hits')], 'push': None, 'buckets': (), 'count': (), 'probe': None},
}
ONE = 'jasmin'                          # эта программа управляет только этим приложением
APPS['scanner'] = {'title': 'Scanner Product', 'cmd': 'scanner', 'home': ('ScannerProduct', 'home-server'), 'path': '/ScannerProduct', 'repo': 'ScannerProduct', 'sub': '', 'guard': 'protect.js', 'config': None, 'sw': False, 'db': False, 'probe': None, 'count': ()}
APPS['zharnama'] = {'title': 'ShielyZharnama', 'cmd': 'zharnama', 'home': ('ShielyZharnama', 'home-server'), 'path': '/ShielyZharnama', 'repo': 'ShielyZharnama', 'sub': '', 'guard': 'protect.js', 'config': None, 'sw': False,
    'patch': (('index.html', rb"const SB='https://[a-z]{20}\.supabase\.co',KEY='[\w.-]+';", "const SB=location.origin+'/ShielyZharnama',KEY='home';"),),
    'src': 'zharnama', 'schemas': ('public', 'app'), 'public': None, 'sig': 'a0106692c1ed02a1f53250f402573ddd',
    'tables': ['public.' + t for t in ('users', 'staff', 'sessions', 'act_requests', 'audit_log', 'attempts', 'ads', 'payments', 'subs', 'chat_threads', 'chat_msgs', 'cfg')],
    'push': None, 'buckets': ('ads',), 'count': (('Объявлений', 'public.ads'), ('Оплат', 'public.payments')), 'probe': ('/rest/v1/rpc/get_public', b'{}', b'"ads"')}
OK_PATH = re.compile(r'^(?!(?:demo|tools|supabase|\.github)/)(?:[\w-]+/)*[\w-][\w.-]*\.(?:html|js|css|json|webmanifest|woff2|png|jpe?g|webp|svg|ico|txt|bin)$')
MAX_FILE, MAX_ALL = 12 << 20, 200 << 20


def use(app):
    """Дальше программа работает только с этим магазином."""
    globals().update(APP=app, A=APPS[app], CMD=APPS[app]['cmd'], BIN='/usr/local/bin/' + APPS[app]['cmd'], USER='shop_' + app, UNIT='shop-' + app, LIB=f'/usr/local/lib/shop-{app}', DATA=f'/var/lib/shop-{app}', COPIES=f'/var/backups/shop-{app}', SOCK=f'/run/shop-{app}/http.sock',
                     STAGE=f'/var/lib/shop-{app}-fetch', ETC=f'/etc/shop-{app}', SECRETS=f'/etc/shop-{app}/secrets.env', TOOL=f'/usr/local/lib/shop-{app}/tool.py')


def installed(app):
    return os.path.exists(f'/etc/systemd/system/shop-{app}.service')


# ---------- чтение из Supabase: только эти таблицы, один снимок, запись запрещена ----------
def sig_sql(app):
    """Подпись устройства базы. Другая подпись: магазин в Supabase изменился после подготовки переноса."""
    a = APPS[app]
    inn = lambda l: ','.join(f"'{x}'" for x in l)
    names = f'in ({inn(a["public"])})' if a['public'] else 'not in (' + inn(['wlc_api', 'wlc_svc', 'api', 'svc', 'botsvc'] + ['push_send', 'bot_watch', 'http_get', 'http_post', 'http_delete', '_http_response', 'jasmin_moved']) + ')'
    own = f"((n.nspname in ({inn(a['schemas'])}) and n.nspname <> 'public') or (n.nspname = 'public' and p.proname {names}))"
    ext = "not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')"
    s = f"n.nspname in ({inn(a['schemas'])})"
    q = [f"""'f',(select md5(string_agg(x,',' order by x collate "C")) from (select n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')'||md5(replace(pg_get_functiondef(p.oid),chr(13),'')) x from pg_proc p join pg_namespace n on n.oid=p.pronamespace where {own} and {ext}) q)""",
         f"""'c',(select md5(string_agg(n.nspname||'.'||c.relname||'.'||a.attname||'|'||format_type(a.atttypid,a.atttypmod)||'|'||a.attnotnull::text||a.attidentity::text||a.attgenerated::text||'|'||coalesce(replace(pg_get_expr(d.adbin,d.adrelid),'extensions.',''),''),',' order by n.nspname collate "C",c.relname collate "C",a.attname collate "C")) from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where c.relkind='r' and a.attnum>0 and not a.attisdropped and {s})""",
         f"""'k',(select md5(string_agg(x,',' order by x collate "C")) from (select r.relname||' '||regexp_replace(pg_get_constraintdef(c.oid),'(public|auth)[.]','','g') x from pg_constraint c join pg_class r on r.oid=c.conrelid join pg_namespace n on n.oid=r.relnamespace where c.contype<>'n' and {s}) q)"""]
    if not a['public']:                  # «Жасмин»: права на строки, таблицы и функции
        q += ["""'p',(select md5(string_agg(x,',' order by x collate "C")) from (select tablename||policyname||permissive||cmd||roles::text||regexp_replace(coalesce(qual,'')||'/'||coalesce(with_check,''),'public[.]','','g') x from pg_policies where schemaname='public') q)""",
              """'g',(select md5(string_agg(x,',' order by x collate "C")) from (select c.relname||r||pr||has_table_privilege(r,c.oid,pr) x from pg_class c, unnest(array['anon','authenticated']) r, unnest(array['select','insert','update','delete']) pr where c.relkind='r' and c.relnamespace='public'::regnamespace) q)""",
              """'t',(select md5(string_agg(x,',' order by x collate "C")) from (select replace(replace(pg_get_triggerdef(t.oid),'public.',''),'auth.','') x from pg_trigger t join pg_class c on c.oid=t.tgrelid where not tgisinternal and (c.relnamespace='public'::regnamespace or tgname='on_auth_user_created')) q)"""]
    q.append(f"""'e',(select md5(string_agg(x,',' order by x collate "C")) from (select p.oid::regprocedure::text||r||has_function_privilege(r,p.oid,'execute') x from pg_proc p, unnest(array['anon','authenticated']) r where p.pronamespace='public'::regnamespace and p.proname {names} and {ext}) q)""")
    return 'select md5((select json_build_object(' + ','.join(q) + ')::text) sig'.replace('::text) sig', ')::text)')


SPECIAL = {'auth.users': '(select id, email, encrypted_password, email_confirmed_at, last_sign_in_at, created_at, updated_at from auth.users where email is not null)',
           'auth.tokens': '(select r.token, r.user_id, r.updated_at from auth.refresh_tokens r join auth.users u on u.id::text = r.user_id where not r.revoked)'}


def read_sql(app):
    a = APPS[app]
    seq = ','.join(f"'{x}'" for x in a['schemas'])
    files = f"(select coalesce(json_agg(json_build_object('b', bucket_id, 'n', name, 's', (metadata->>'size')::bigint)), '[]') from storage.objects where bucket_id in ({','.join(repr(b) for b in a['buckets'])}))" if a['buckets'] else "'[]'::json"
    rows = ' union all '.join(f"select '{t}' t, (select coalesce(json_agg(x), '[]') from {SPECIAL.get(t, t)} x) r" for t in a['tables'])
    return f"""select json_build_object('at', now(), 'sig', ({sig_sql(app)}),
 'seq', (select coalesce(json_object_agg(schemaname || '.' || sequencename, last_value), '{{}}') from pg_sequences where schemaname in ({seq}) and last_value is not null),
 'files', {files}, 'tables', (select json_object_agg(t, r) from ({rows}) q));"""


CREATE = "create database %s owner %s encoding 'UTF8' locale 'C.UTF-8' locale_provider icu icu_locale 'en-US' template template0;"
TUNE = ('revoke all on database {0} from public;', 'alter database {0} set search_path = "$user", public, extensions;', "alter database {0} set timezone = 'UTC';")
PHOTOS = ''                              # другой адрес фото только для проверки программы
NO_LAN = '127.0.0.0/8 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 169.254.0.0/16 100.64.0.0/10 ::1/128 fc00::/7 fe80::/10'

def units(port, base, own):
    """Программы systemd одного магазина."""
    at = f'{40 + sorted(APPS).index(APP) * 3 % 20:02d}'
    return {f'{UNIT}-update.service': f"""[Unit]
Description={UNIT}: new version from GitHub
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I {TOOL} fetch
ExecStartPost=+/usr/bin/python3 -I {TOOL} apply
DynamicUser=yes
StateDirectory={UNIT}-fetch
UMask=0022
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateDevices=yes
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK
MemoryMax=900M
TimeoutStartSec=1200
""", f'{UNIT}-update.timer': f"""[Unit]
Description={UNIT}: check for a new version

[Timer]
OnBootSec=4min
OnUnitActiveSec=30min
RandomizedDelaySec=120

[Install]
WantedBy=timers.target
""", f'{UNIT}.service': f"""[Unit]
Description=Shop {APP}
Wants=postgresql.service network-online.target
After=postgresql.service network-online.target tailscaled.service
StartLimitIntervalSec=0

[Service]
User={USER}
Group={USER}
ExecStart=/usr/bin/node {LIB}/srv/current/server.mjs
Environment=NODE_ENV=production SHOP_DB={USER} SHOP_SOCK={SOCK} SHOP_FILES={DATA}/files SHOP_WWW={LIB}/www SHOP_PGPORT={port} SHOP_BASE={base}
EnvironmentFile=-{SECRETS}
Restart=always
RestartSec=3
RuntimeDirectory={UNIT}
RuntimeDirectoryMode=0750
StateDirectory={UNIT}
StateDirectoryMode=0700
UMask=0077
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6 AF_NETLINK
IPAddressDeny={NO_LAN}
IPAddressAllow=127.0.0.53 127.0.0.54 100.100.100.100 {own}
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
RestrictNamespaces=yes
LockPersonality=yes
CapabilityBoundingSet=
MemoryMax=700M
TasksMax=200

[Install]
WantedBy=multi-user.target
""", f'{UNIT}-copy.service': f"""[Unit]
Description={UNIT}: daily copy of data
After=postgresql.service

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I {TOOL} backup
Nice=10
""", f'{UNIT}-copy.timer': f"""[Unit]
Description={UNIT}: daily copy of data

[Timer]
OnCalendar=*-*-* 03:{at}:00 Asia/Almaty
Persistent=true

[Install]
WantedBy=timers.target
""", f'{UNIT}-keep.service': f"""[Unit]
Description={UNIT}: own address on the shared port
After=tailscaled.service postgresql.service

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I {TOOL} keep
""", f'{UNIT}-keep.timer': f"""[Unit]
Description={UNIT}: own address on the shared port

[Timer]
OnBootSec=2min
OnUnitActiveSec=2min

[Install]
WantedBy=timers.target
"""}


def print(*a, **k):
    try:
        builtins.print(*a, **k)
    except OSError:
        pass


def stop(text):
    print('\nСТОП. ' + text)
    sys.exit(1)


def run(*a, check=True, env=None):
    r = subprocess.run(a, stdin=subprocess.DEVNULL, capture_output=True, text=True, env={**os.environ, **(env or {})})
    if check and r.returncode:
        stop(f'Команда не сработала: {" ".join(a)}\n{(r.stderr or r.stdout).strip()[-600:]}')
    return r.stdout


def write(path, text, mode=0o644):
    with open(path + '.new', 'w' if isinstance(text, str) else 'wb', opener=lambda p, f: os.open(p, f, mode)) as f:
        f.write(text)
    os.chmod(path + '.new', mode)
    os.replace(path + '.new', path)


def point(link, target):
    """Заменяет ссылку без перерыва."""
    if os.path.lexists(link + '.new'):
        os.unlink(link + '.new')
    os.symlink(target, link + '.new')
    os.replace(link + '.new', link)


# ---------- загрузка с GitHub (без прав root, запускает systemd) ----------
def download(repo, branch, name):
    """Архив хранилища или None, если версия не изменилась."""
    tag_file = f'{STAGE}/{name}.etag'
    tag = open(tag_file).read() if os.path.exists(tag_file) else ''
    req = urllib.request.Request(GH % (repo, branch), headers={'User-Agent': 'home-server', **({'If-None-Match': tag} if tag else {})})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            data, new = r.read(MAX_ALL + 1), r.headers.get('ETag', '')
    except urllib.error.HTTPError as e:
        if e.code == 304:
            return None
        raise
    if len(data) > MAX_ALL:
        raise SystemExit('Архив слишком большой.')
    files, total = {}, 0
    with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as t:
        for m in t:
            n = m.name.partition('/')[2]
            if not m.isreg() or m.size > MAX_FILE:
                continue
            total += m.size
            if total > MAX_ALL:
                raise SystemExit('Архив слишком большой.')
            files[n] = t.extractfile(m).read()
    return files, new


def stage(name, files, tag):
    """Кладёт новую версию рядом. Содержимое не изменилось: магазин не перезапускается."""
    mark = hashlib.sha256(b''.join(n.encode() + b'\0' + hashlib.sha256(files[n]).digest() for n in sorted(files))).hexdigest()
    old = f'{STAGE}/{name}.mark'
    same = os.path.exists(old) and open(old).read() == mark
    todo = [(f'{name}.etag', tag)]
    if not same:
        ver = time.strftime('%Y%m%d-%H%M%S', time.gmtime())
        top = f'{STAGE}/{name}.d'
        shutil.rmtree(top, ignore_errors=True)
        for n, body in files.items():
            p = f'{top}/{ver}/{n}'
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'wb') as f:
                f.write(body)
        todo += [(f'{name}.next', ver), (f'{name}.mark', mark)]
    for n, v in todo:
        with open(f'{STAGE}/{n}', 'w') as f:
            f.write(v)
    print(f'{name}: ' + ('версия не изменилась.' if same else f'загружена версия {ver}, файлов {len(files)}.'))


def fetch():
    os.umask(0o022)
    bad, names = [], ['server', *(['pages'] if A['repo'] else [])]
    for name in names:
        try:
            got = download(*(A['home'] if name == 'server' else (A['repo'], 'main')), name)
            if not got:
                print(f'{name}: версия не изменилась.')
                continue
            files, tag = got
            if name == 'server':
                files = {n[len(APP) + 1:]: b for n, b in files.items() if re.fullmatch(re.escape(APP) + r'/(server\.mjs|db/\d{3}_\w+\.sql)', n)}
                if 'server.mjs' not in files or (A.get('db', True) and len(files) < 3):
                    raise ValueError('нет файлов сервера')
            else:
                sub, guard, mark = A['sub'], A['guard'], re.compile(rb'u\.origin\s*!==\s*location\.origin')
                files = {n[len(sub):]: b for n, b in files.items() if n.startswith(sub) and OK_PATH.match(n[len(sub):])}
                miss = [n for n in ('index.html', 'sw.js', guard, *(['config.js'] if A['config'] else [])) if not files.get(n)]
                if miss:
                    raise ValueError('нет файлов: ' + ', '.join(miss))
                if not re.search(rb'<script src="' + guard.encode() + rb'(\?[^"]*)?">', files['index.html']):
                    raise ValueError('нет защиты от копирования')
                if (A.get('sw', True) and len(mark.findall(files['sw.js'])) != 1) or files['index.html'].count(b'<head>') != 1:
                    raise ValueError('другой вид файлов страницы')
                # База стоит на том же адресе, что и страницы. Память приложения не должна хранить ответы базы.
                files['sw.js'] = mark.sub(lambda m: b'(' + m.group() + rb' || /\/((rest|auth|storage|functions)\/v1|kaspi)\//.test(u.pathname))', files['sw.js'])
                if A['config']:
                    files['config.js'] = ('// Домашний сервер. Supabase здесь не используется.\n' + A['config'].replace("'@URL@'", f"location.origin + '{A['path']}'") + '\n').encode()
                for n, what, to in A.get('patch', ()):
                    files[n], k = re.subn(what, lambda m: to.encode(), files[n])
                    if k != 1:
                        raise ValueError('другой вид адреса базы на странице')
                files['index.html'] = files['index.html'].replace(b'<head>', f"<head><script>if(location.pathname==='{A['path']}')location.replace('{A['path']}/'+location.search+location.hash)</script>".encode())
            stage(name, files, tag)
        except (OSError, ValueError, tarfile.TarError) as e:
            bad.append(f'{name}: {e}')
    if bad:
        print('Старая версия осталась. ' + '; '.join(bad))
        if not all(os.path.exists(f'{STAGE}/{n}.next') for n in names):
            raise SystemExit(1)


def apply():
    """Ставит загруженное: база, сервер, страницы. Новый сервер не отвечает: возвращается старый."""
    def take(name, root):
        f = f'{STAGE}/{name}.next'
        ver = open(f).read().strip() if os.path.exists(f) else ''
        if not re.fullmatch(r'\d{8}-\d{6}', ver) or os.path.exists(f'{root}/{ver}') or not os.path.isdir(f'{STAGE}/{name}.d/{ver}'):
            return ''
        os.makedirs(root, exist_ok=True)
        shutil.copytree(f'{STAGE}/{name}.d/{ver}', f'{root}/{ver}.part', symlinks=True)
        for d, _, names in os.walk(f'{root}/{ver}.part'):
            for p in (d, *(os.path.join(d, n) for n in names)):
                os.chown(p, 0, 0, follow_symlinks=False)
                if not os.path.islink(p):
                    os.chmod(p, 0o755 if os.path.isdir(p) else 0o644)
        os.rename(f'{root}/{ver}.part', f'{root}/{ver}')
        return ver

    def clean(root, cur):
        for x in sorted(v for v in os.listdir(root) if re.fullmatch(r'\d{8}-\d{6}', v))[:-2]:
            if x != cur:
                shutil.rmtree(f'{root}/{x}', ignore_errors=True)

    if ver := take('pages', LIB + '/pages'):
        point(LIB + '/www', f'{LIB}/pages/{ver}')
        clean(LIB + '/pages', ver)
        print(f'Страницы: версия {ver} работает.')
    srv, cur = LIB + '/srv', LIB + '/srv/current'
    ver = take('server', srv)
    if not ver:
        return
    old = os.readlink(cur) if os.path.islink(cur) else ''
    try:
        if A.get('db', True):
            schema(f'{srv}/{ver}/db')
        point(cur, ver)
        run('systemctl', 'restart', UNIT + '.service')
        if not healthy():
            raise RuntimeError('Сервер приложения не отвечает.\n' + run('journalctl', '-u', UNIT + '.service', '-n', '8', '-o', 'cat', '--no-pager', check=False))
    except (RuntimeError, SystemExit) as e:
        if old:
            point(cur, old)
            run('systemctl', 'restart', UNIT + '.service')
            healthy()
            print('Вернул старую версию сервера.')     # папка новой версии остаётся: повторной попытки не будет
        raise SystemExit(str(e) or 1)
    clean(srv, ver)
    print(f'Сервер: версия {ver} работает.')


def http(path, method='GET', body=b'', head=''):
    """Запрос к серверу магазинов через файл-сокет."""
    try:
        with socket.socket(socket.AF_UNIX) as c:
            c.settimeout(20)
            c.connect(SOCK)
            c.sendall(f'{method} {path} HTTP/1.1\r\nHost: home\r\nConnection: close\r\nContent-Type: application/json\r\n{head}Content-Length: {len(body)}\r\n\r\n'.encode() + body)
            out = b''
            while d := c.recv(65536):
                out += d
        return out if out.startswith(b'HTTP/1.1 200') else b''
    except OSError:
        return b''


def probe_ok(b):
    return A['probe'][2] in b


def healthy(wait=60):
    end = time.time() + wait
    while time.time() < end:
        if b'"ok":true' in http('/health') and (not A['probe'] or probe_ok(b := http(A['probe'][0], 'POST' if A['probe'][1] else 'GET', A['probe'][1] or b'')) or b'\r\nnull' in b):
            return True
        if run('systemctl', 'show', UNIT + '.service', '-p', 'NRestarts', '--value', check=False).strip() not in ('', '0', '1'):
            return False
        time.sleep(1)
    return False


# ---------- база ----------
def pg_port():
    rows = [r.split() for r in run('pg_lsclusters', '-h', check=False).splitlines()] if shutil.which('pg_lsclusters') else []
    ports = sorted((int(r[2]) for r in rows if len(r) > 3 and r[3].startswith('online')), key=lambda p: (p != 5432, p))
    return ports[0] if ports else None


def unit_text():
    f = f'/etc/systemd/system/{UNIT}.service'
    return open(f).read() if os.path.exists(f) else stop(f'{A["title"]}: приложение не стоит. Введите: sudo {CMD} install')


def unit_port():
    return re.search(r'SHOP_PGPORT=(\d+)', unit_text()).group(1)


def base_url():
    return re.search(r'SHOP_BASE=(\S+)', unit_text()).group(1)


def psql(text, user='', db='', port=None, **v):
    args = [x for k, val in v.items() for x in ('-v', f'{k}={val}')]
    r = subprocess.run(['runuser', '-u', user or USER, '--', 'psql', '-XqAt', '-p', str(port or unit_port()), '-d', db or USER, '-v', 'ON_ERROR_STOP=1', *args, '-f', '-'],
                       cwd='/', capture_output=True, input=text if isinstance(text, bytes) else text.encode())
    if r.returncode:
        err = re.sub(r'^.*?ERROR:\s*', '', r.stderr.decode(errors='replace').strip(), flags=re.S).splitlines()
        stop('База: ' + (err[0][:300] if err else 'ошибка'))
    return r.stdout.decode().strip()


def kv(k, v=None):
    if not A.get('db', True):
        return 'live' if k == 'mode' else ''
    if v is None:
        return psql("select value from home.kv where key = :'k';", k=k)
    psql("insert into home.kv values (:'k', :'v') on conflict (key) do update set value = excluded.value;", k=k, v=v)


def schema(folder):
    """Устройство базы: все файлы сразу или ничего."""
    parts = [open(f'{folder}/{n}', 'rb').read() for n in sorted(os.listdir(folder))]
    mark = hashlib.sha256(b'\0'.join(parts)).hexdigest()
    have = psql("select to_regclass('home.kv') is not null;") == 't'
    if have and kv('schema') == mark:
        return
    if have:
        backup('до обновления')
    psql(b'set client_min_messages = warning;\nbegin;\n' + b'\n'.join(parts) + b"\ninsert into home.kv values ('schema', '" + mark.encode() + b"') on conflict (key) do update set value = excluded.value;\ncommit;\n")
    print('Устройство базы обновлено.')


def packages():
    need, db = [], A.get('db', True)
    if db and not pg_port():
        need.append('postgresql')
    if not os.path.exists('/usr/bin/node'):
        need.append('nodejs')
    if need:
        print('    Ставлю из Ubuntu: ' + ', '.join(need) + '. Это занимает несколько минут.', flush=True)
        env = {'DEBIAN_FRONTEND': 'noninteractive', 'NEEDRESTART_SUSPEND': '1', 'LC_ALL': 'C.UTF-8'}
        run('apt-get', '-o', 'DPkg::Lock::Timeout=600', '-qq', 'update', env=env, check=False)
        run('apt-get', '-o', 'DPkg::Lock::Timeout=600', '-qq', 'install', '-y', '--no-install-recommends', *need, env=env)
    v = run('/usr/bin/node', '--version')
    if int(re.match(r'v(\d+)', v).group(1)) < 20:
        stop('Нужен Node.js 20 или новее. На сервере стоит ' + v.strip())
    if not db:
        return 0
    for _ in range(30):
        if p := pg_port():
            return p
        time.sleep(1)
    stop('База PostgreSQL не запустилась. Пришлите снимок ответа команды: pg_lsclusters')


def make_base(port):
    """Своя база и свой пользователь. Другие приложения не могут открыть эту базу."""
    try:
        pwd.getpwnam(USER)
    except KeyError:
        run('useradd', '--system', '--user-group', '--no-create-home', '--home-dir', DATA, '--shell', '/usr/sbin/nologin', USER)
    if not A.get('db', True):
        return
    q = lambda t: psql(t, 'postgres', 'postgres', port)
    for r, opt in (('anon', 'nologin'), ('authenticated', 'nologin'), ('service_role', 'nologin bypassrls'), (USER, 'login connection limit 20')):
        if not q(f"select 1 from pg_roles where rolname = '{r}';"):
            q(f'create role {r} {opt};')
    q(f'grant anon, authenticated, service_role to {USER};')
    if not q(f"select 1 from pg_database where datname = '{USER}';"):
        q(CREATE % (USER, USER))
    for t in TUNE:
        q(t.format(USER))


# ---------- перенос данных ----------
def get(url, body=None, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, body, {'Content-Type': 'application/json', 'User-Agent': 'home-server'}), timeout=120) as r:
                return r.read(MAX_ALL)
        except urllib.error.HTTPError as e:
            if e.code < 500 or i == tries - 1:
                raise
        except OSError:
            if i == tries - 1:
                raise
        time.sleep(3)


ASKED = {}                               # пароли этого запуска, только в памяти


def ask_data():
    """Спрашивает пароль базы Supabase и читает данные этого магазина."""
    ref, region, title = FROM[A['src']]
    ca = '/run/shop-ca.crt'
    write(ca, CA)
    got = ASKED.setdefault(A['src'], {'pw': '', 'hosts': [(f'aws-{n}-{region}.pooler.supabase.com', f'postgres.{ref}') for n in (1, 0, 2, 3, 4, 5)] + [(f'db.{ref}.supabase.co', 'postgres')]})
    sql = f"set client_min_messages = error; begin isolation level repeatable read read only; set local statement_timeout = '180s'; set local search_path = \"$user\", public, extensions;\n{read_sql(APP)}\nrollback;"
    for n in range(4):
        try:
            pw = got['pw'] or getpass.getpass(f'    Вставьте пароль базы Supabase «{title}». Экран не показывает пароль: ').strip()
        except (EOFError, OSError):
            stop('Пароль не введён. Повторите команду.')
        if not pw:
            continue
        print('    Читаю данные из Supabase', flush=True)
        seen = ''
        for host, user in list(got['hosts']):
            r = subprocess.run(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'], input=sql.encode(), capture_output=True, cwd='/', env={'PATH': os.environ.get('PATH', '/usr/bin'), 'PGHOST': host, 'PGPORT': '5432', 'PGUSER': user,
                               'PGPASSWORD': pw, 'PGDATABASE': 'postgres', 'PGSSLMODE': TLS, 'PGSSLROOTCERT': ca, 'PGCONNECT_TIMEOUT': '15', 'PGCLIENTENCODING': 'UTF8', 'PGOPTIONS': ''})
            if not r.returncode:
                got.update(pw=pw, hosts=[(host, user)])
                return r.stdout
            err = r.stderr.decode(errors='replace').strip().replace(pw, '…')
            if re.search(r'password|SASL|authentication', err, re.I) and not re.search(r'tenant|not found', err, re.I):
                got.update(pw='', hosts=[(host, user)])                 # адрес верный, пароль нет
                print('    Пароль не подходит. Попробуйте ещё раз.')
                break
            seen += f'\n    {host}: {err.split("failed:")[-1].strip().splitlines()[0][:160] if err else "нет ответа"}'
        else:
            print('    Адрес базы не найден сам.' + seen)
            print('    Откройте Supabase. Нажмите Connect. Выберите Session pooler. Скопируйте строку.')
            try:
                m = re.search(r'aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com', input('    Вставьте строку сюда: '))
            except (EOFError, OSError):
                m = None
            if not m:
                stop('В строке нет адреса базы. Данные не изменены. Пришлите снимок этого текста.')
            got.update(pw=pw, hosts=[(m.group(0), f'postgres.{ref}')])
    stop('Пароль не подошёл. Нужен пароль базы: Supabase, Database, Settings, Reset database password. Повторите команду.')


def sync(live=False):
    if kv('mode') == 'live':
        stop(f'{A["title"]} уже работает на этом ноутбуке. Повторный перенос сотрёт новые заказы. Данные не изменены.')
    url, old, ORDER = base_url(), HOST % FROM[A['src']][0], A['tables']
    text = ask_data().decode()
    data = json.loads(text.replace(old, url).replace(old.replace('/', r'\/'), url) if A['repo'] else text)   # адреса фото ведут на свой сервер
    if data.get('sig') != A['sig']:
        stop('База в Supabase изменилась после подготовки переноса. Данные не записаны. Сообщите об этом Claude.')
    T = data['tables']
    if set(T) != set(ORDER):
        stop('Supabase прислала не все таблицы. Данные не записаны. Сообщите об этом Claude.')
    if 'auth.tokens' in T:
        T['auth.tokens'] = [{'hash': '\\x' + hashlib.sha256(r['token'].encode()).hexdigest(), 'user_id': r['user_id'], 'created_at': r['updated_at']} for r in T['auth.tokens']]
    if not live:                         # до переключения сервер не отправляет уведомления на телефоны
        if A['push']:
            T[A['push']] = []
    # Закрытые фото клиентов Supabase отдаёт только своему серверу.
    closed = [f for f in data['files'] if f['b'].endswith('private') and not os.path.exists(f'{DATA}/files/{f["b"]}/{f["n"]}')]
    data['files'] = [f for f in data['files'] if not f['b'].endswith('private')]
    print(f'    Фото: {len(data["files"])}', flush=True)
    if any((f['s'] or 0) > 1000 for f in closed):
        print(f'    Закрытые фото клиентов не перенесены: {len(closed)}. Сообщите об этом Claude.')
    u = pwd.getpwnam(USER)
    for f in data['files']:
        if not re.fullmatch(r'[\w-]+', f['b']) or not re.fullmatch(r'(?:[\w-]+/){0,3}[\w-]+\.\w{2,5}', f['n']):
            stop('Неверное имя фото. Данные не записаны. Сообщите об этом Claude.')
        p = f'{DATA}/files/{f["b"]}/{f["n"]}'
        if os.path.exists(p) and os.path.getsize(p) == f['s']:
            continue
        try:
            body = get(f'{PHOTOS or old}/storage/v1/object/public/{f["b"]}/{urllib.parse.quote(f["n"])}')
        except OSError as e:
            stop(f'Фото не скачалось: {e}. Данные не записаны. Повторите команду.')
        if f['s'] is not None and len(body) != f['s']:
            stop('Фото скачалось не полностью. Данные не записаны. Повторите команду.')
        d = os.path.dirname(p)
        os.makedirs(d, exist_ok=True)
        write(p, body, 0o600)
    for d, _, names in os.walk(DATA + '/files'):
        for p in (d, *(os.path.join(d, n) for n in names)):
            os.chown(p, u.pw_uid, u.pw_gid)
    if psql("select value from home.kv where key = 'synced';"):
        backup('до переноса')
    q = lambda s: '$' + tag + '$' + s + '$' + tag + '$'
    tag = 'x' + secrets.token_hex(12)
    plain = json.dumps(T, ensure_ascii=False)
    while tag in plain:
        tag = 'x' + secrets.token_hex(12)
    S = ['set client_min_messages = warning;', 'begin;', f'truncate {", ".join(ORDER)}, net.queue;']
    S += [f'alter table {t} disable trigger user;' for t in ORDER]
    for t in ORDER:
        if T[t]:
            cols = ', '.join('"' + c.replace('"', '') + '"' for c in T[t][0])
            S.append(f'insert into {t} ({cols}) overriding system value select {cols} from json_populate_recordset(null::{t}, {q(json.dumps(T[t], ensure_ascii=False))}::json);')
    S += [f'alter table {t} enable trigger user;' for t in ORDER]
    for name, v in data['seq'].items():
        if not re.fullmatch(r'\w+\.\w+', name) or name.split('.')[0] not in A['schemas']:
            stop('Неверное имя счётчика. Данные не записаны.')
        S.append(f"select setval('{name}', {int(v)}) is null where to_regclass('{name}') is null;")
        S.append(f"do $q$ begin perform setval('{name}', {int(v)}); end $q$;")
    if APP == 'bot':                     # чтение магазинов идёт только через их адреса
        S.append("update bot.sites set watch = '', watch_arg = '';")
    if APP == 'jasmin':
        S.append("insert into home.kv select 'role:' || phone, role from public.profiles where role in ('seller', 'developer') on conflict (key) do update set value = excluded.value;")
    S += [f"insert into home.kv values ('synced', {q(data['at'])}), ('mode', '{'live' if live else 'check'}'), ('counts', {q(json.dumps({t: len(T[t]) for t in ORDER}))}) on conflict (key) do update set value = excluded.value;",
          'commit;', 'select json_object_agg(t, n) from (' + ' union all '.join(f"select '{t}' t, count(*) n from {t}" for t in ORDER) + ') q;']
    have = json.loads(psql('\n'.join(S)).splitlines()[-1])
    diff = [t for t in ORDER if have[t] != len(T[t])]
    if diff:
        stop('Число строк не совпало: ' + ', '.join(diff) + '. Сообщите об этом Claude.')
    run('systemctl', 'restart', UNIT + '.service')
    if not healthy():
        stop(f'Сервер приложения не отвечает. Введите: sudo journalctl -u {UNIT} -n 20 --no-pager')
    if A['count']:
        print('    Перенесено. ' + ' '.join(f'{n}: {have[t]}.' for n, t in A['count']) + ' Все строки совпали с Supabase.')
    else:
        print('    Перенесено. Все строки совпали с Supabase.')


# ---------- копии ----------
def link_tree(a, b):
    """Копия папки фото. Фото не меняются, поэтому копия не занимает место второй раз."""
    def one(x, y):
        try:
            os.link(x, y)
        except OSError:
            shutil.copy2(x, y)
    shutil.copytree(a, b, copy_function=one, ignore=shutil.ignore_patterns('*.tmp', '*.new'))


def copies():
    return sorted((x for x in (os.listdir(COPIES) if os.path.isdir(COPIES) else []) if re.fullmatch(r'\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d', x)), reverse=True)


def backup(why=''):
    os.makedirs(COPIES, exist_ok=True)
    os.chmod(COPIES, 0o700)
    while True:
        name = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5))).strftime('%Y-%m-%d_%H-%M-%S')
        if not os.path.exists(f'{COPIES}/{name}') and not os.path.exists(f'{COPIES}/.{name}'):
            break
        time.sleep(0.3)
    tmp, port = f'{COPIES}/.{name}', unit_port()
    os.mkdir(tmp, 0o700)
    um = os.umask(0o077)
    with open(tmp + '/base.dump', 'wb') as f:
        r = subprocess.run(['runuser', '-u', USER, '--', 'pg_dump', '-p', port, '-d', USER, '-Fc'], cwd='/', stdout=f, stderr=subprocess.PIPE)
        f.flush()
        os.fsync(f.fileno())
    if r.returncode or subprocess.run(['pg_restore', '-l', tmp + '/base.dump'], capture_output=True).returncode:
        shutil.rmtree(tmp)
        stop('Копия не сделана: ' + r.stderr.decode(errors='replace')[-300:])
    if os.path.isdir(DATA + '/files'):
        link_tree(DATA + '/files', tmp + '/files')
    if why:
        write(tmp + '/why.txt', why, 0o600)
    os.rename(tmp, f'{COPIES}/{name}')
    for x in copies()[KEEP:]:
        shutil.rmtree(f'{COPIES}/{x}')
    os.umask(um)
    print(f'    Копия готова: {name}')


def backups():
    for x in copies() or stop(f'Копий ещё нет. Введите: sudo {CMD} backup'):
        why = open(f'{COPIES}/{x}/why.txt').read() if os.path.exists(f'{COPIES}/{x}/why.txt') else ''
        print(f'{x}  {os.path.getsize(f"{COPIES}/{x}/base.dump") / 1024:.0f} КБ  {why}'.rstrip())


def restore(which=''):
    port = unit_port()
    src = which if which.startswith('/') else f'{COPIES}/{which or (copies() or [stop("Копий нет.")])[0]}'
    if not os.path.isfile(src + '/base.dump'):
        stop(f'Нет такой копии. Введите: sudo {CMD} backups')
    adm, mode = lambda t: psql(t, 'postgres', 'postgres', port), kv('mode')
    print('1/4 Сохраняю нынешние данные')
    backup('до восстановления')
    print('2/4 Читаю копию ' + os.path.basename(src))
    adm(f'drop database if exists {USER}_new;')
    adm(CREATE % (USER + '_new', USER))
    with open(src + '/base.dump', 'rb') as f:
        r = subprocess.run(['runuser', '-u', USER, '--', 'pg_restore', '-p', port, '-d', USER + '_new', '--no-owner', '--exit-on-error'], cwd='/', stdin=f, capture_output=True)
    if r.returncode:
        adm(f'drop database if exists {USER}_new;')
        stop('Копия не читается. Данные не изменены.\n' + r.stderr.decode(errors='replace')[-300:])
    new = DATA + '/files.new'
    shutil.rmtree(new, ignore_errors=True)
    if os.path.isdir(src + '/files'):
        link_tree(src + '/files', new)
    else:
        os.mkdir(new)
    u = pwd.getpwnam(USER)
    for d, _, names in os.walk(new):
        for p in (d, *(os.path.join(d, n) for n in names)):
            os.chown(p, u.pw_uid, u.pw_gid)
    print('3/4 Меняю данные')
    run('systemctl', 'stop', UNIT + '.service')
    adm(f"select pg_terminate_backend(pid) from pg_stat_activity where datname = '{USER}';")
    adm(f'drop database if exists {USER}_old;')
    adm(f'begin; alter database {USER} rename to {USER}_old; alter database {USER}_new rename to {USER}; commit;')
    for t in TUNE:
        adm(t.format(USER))
    shutil.rmtree(DATA + '/files', ignore_errors=True)
    os.rename(new, DATA + '/files')
    print('4/4 Запускаю сервер')
    schema(LIB + '/srv/current/db')
    if mode:
        kv('mode', mode)                 # старая копия не возвращает режим проверки
    run('systemctl', 'start', UNIT + '.service')
    if not healthy():
        stop('Сервер не отвечает после восстановления. Пришлите снимок этого текста.')
    adm(f'drop database if exists {USER}_old;')
    print('ГОТОВО. Данные восстановлены.')


# ---------- Tailscale ----------
def ts_json(*a):
    try:
        return json.loads(run('tailscale', *a, '--json') or '{}') or {}
    except ValueError:
        return {}


def ts_ready():
    exe = shutil.which('tailscale') or stop('Tailscale не найден на этом сервере.')
    if '/snap/' in exe:
        stop('Tailscale стоит как snap. Пришлите снимок этого текста.')
    st = ts_json('status')
    if st.get('BackendState') != 'Running':
        stop('Tailscale не подключён. Введите: sudo tailscale up')
    return st['Self']['DNSName'].rstrip('.'), ' '.join(st['Self'].get('TailscaleIPs') or [])


def handlers():
    """Адреса порта магазинов: путь и программа. Открыт ли порт для всех."""
    cfg = ts_json('serve', 'status')
    out, public = {}, False
    for hp, web in (cfg.get('Web') or {}).items():
        if hp.endswith(f':{PORT}'):
            out.update({p.rstrip('/') or '/': h.get('Proxy') or '?' for p, h in (web.get('Handlers') or {}).items()})
            public = public or bool((cfg.get('AllowFunnel') or {}).get(hp))
    return out, public


def ours():
    return handlers()[0].get(A['path']) == 'unix:' + SOCK


def port_busy():
    """Мешает ли другая программа. Порт общий: у каждого магазина свой путь, чужие пути не меняются."""
    have = handlers()[0]
    if have:
        return have.get(A['path'], 'unix:' + SOCK) != 'unix:' + SOCK
    cfg = ts_json('serve', 'status')
    used = {int(p) for p in (cfg.get('TCP') or {})}
    for fg in (cfg.get('Foreground') or {}).values():
        used |= {int(p) for p in (fg.get('TCP') or {})}
    for f in ('/proc/net/tcp', '/proc/net/tcp6'):
        try:
            used |= {int(x.split()[1].rpartition(':')[2], 16) for x in open(f).readlines()[1:] if x.split()[3] == '0A'}
        except OSError:
            pass
    return PORT in used


def serve(public):
    """Добавляет путь приложения. Порт уже открыт для всех: он остаётся открытым, другие приложения не меняются."""
    want = public
    for n in range(6):                       # другая программа может менять адреса в ту же секунду
        before, was = handlers()
        if want and not was and any(p != A['path'] and not re.fullmatch(r'unix:/run/shop-[\w-]+/http\.sock', v) for p, v in before.items()):
            stop(f'На порту {PORT} стоит другое приложение, закрытое для всех. Порт открывается целиком. Ничего не изменено. Пришлите снимок этого текста.')
        public = want or was
        r = subprocess.run(['tailscale', 'funnel' if public else 'serve', '--bg', '--yes', f'--https={PORT}', '--set-path=' + A['path'], 'unix:' + SOCK], stdin=subprocess.DEVNULL, capture_output=True, text=True)
        if not r.returncode or 'etag mismatch' not in r.stdout + r.stderr:
            break
        time.sleep(1 + secrets.randbelow(20) / 10)
    after, now = handlers()
    if r.returncode or not ours() or now != public or any(after.get(p) != v for p, v in before.items()):
        stop('Tailscale не открыл адрес. Если ниже есть ссылка, откройте её. Потом повторите команду. Если ссылки нет, пришлите снимок.\n' + (r.stdout + r.stderr).strip()[-600:])


def answer(url):
    try:
        if not A['repo']:
            return b'"ok":true' in get(url + '/health', tries=1) or 'бот не отвечает'
        if b'protect.js' not in get(url + '/', tries=1):
            return 'открывается не та страница'
        return not A['probe'] or probe_ok(get(url + A['probe'][0], A['probe'][1], 1)) or 'база не отвечает'
    except Exception as e:
        return str(e)


def wait_answer(url):
    end = time.time() + 120
    while (r := answer(url)) is not True and time.time() < end:
        time.sleep(4)
    return r


def stores():
    """Сканер пишет в магазин на этом ноутбуке, если магазин открыт здесь для всех. Иначе он пишет по прежнему адресу."""
    host, found, now = ts_ready()[0], {}, APP
    cfg = ts_json('serve', 'status')
    for hp, web in (cfg.get('Web') or {}).items():
        if not (cfg.get('AllowFunnel') or {}).get(hp):
            continue
        port = hp.rpartition(':')[2]
        base, have = f'https://{host}' + ('' if port == '443' else ':' + port), web.get('Handlers') or {}
        to = lambda p: (have.get(p) or {}).get('Proxy') or ''
        if to('/') == 'unix:/run/wlc/http.sock' and os.path.exists('/var/lib/wlc/moved'):
            found['wlc'] = {'api': base + '/WoodLasercutQazaqstan', 'rel': True}
        if to('/Rise') and os.path.exists('/etc/systemd/system/rise.service'):
            found['rise'] = {'api': base + '/Rise'}
        if to('/Jasmin') == 'unix:/run/shop-jasmin/http.sock' and installed('jasmin'):
            use('jasmin')
            if kv('mode') == 'live':
                found['jasmin'] = {'url': base + '/Jasmin', 'key': 'home'}
            use(now)
    f = DATA + '/stores.json'
    # Адрес пропал на минуту: сканер не возвращается к прежней базе, пока магазин стоит на этом ноутбуке.
    unit = {'wlc': 'wlc', 'rise': 'rise', 'jasmin': 'shop-jasmin'}
    for k, v in (json.load(open(f)) if os.path.exists(f) else {}).items():
        if k not in found and k in unit and os.path.exists(f'/etc/systemd/system/{unit[k]}.service'):
            found[k] = v
    text = json.dumps(found)
    if not os.path.exists(f) or open(f).read() != text:
        write(f, text)


def keep():
    """Другая программа на общем порту может убрать весь порт. Проверка возвращает адрес этого приложения."""
    if not installed(APP) or not kv('mode'):
        return
    if APP == 'scanner':
        stores()
    have, public = handlers()
    if have.get(A['path']) == 'unix:' + SOCK or have.get(A['path']):
        return                               # адрес на месте или занят: ничего не меняется
    live = kv('mode') == 'live'
    if live and not public and have:
        live = False                         # порт закрыт, на нём чужое приложение: открыть его может только владелец
    serve(live)
    print('Адрес возвращён.')


def bot_link():
    """Бот имеет свою базу. Он получает адрес и ключ «Жасмин», если магазин работает на этом ноутбуке."""
    if not (installed('bot') and installed('jasmin')):
        return
    now = APP
    use('jasmin')
    on, url, key, probe = kv('mode') == 'live', base_url(), kv('bot_key'), A['probe']
    use('bot')
    if on:
        psql("update bot.sites set watch = '', watch_arg = '', api = :'api'::jsonb, remote = :'remote'::jsonb where id = 'jasmin';",
             api=json.dumps({'url': url + probe[0], 'method': 'GET', 'key': 'home'}), remote=json.dumps({'url': url + '/rest/v1/rpc/bot_watch', 'key': 'home', 'secret': key}))
    use(now)


# ---------- команды ----------
def install():
    print(f'\n===== {A["title"]} =====')
    print('1/6 Проверяю Tailscale')
    host, ips = ts_ready()
    if port_busy():
        stop(f'Порт {PORT} занят другой программой. Ничего не изменено. Пришлите снимок этого текста.')
    print('2/6 Готовлю программы' + (f' и свою базу {USER}' if A.get('db', True) else ''), flush=True)
    db, url = packages(), f'https://{host}:{PORT}{A["path"]}'
    make_base(db)
    os.makedirs(LIB, exist_ok=True)
    os.makedirs(ETC, mode=0o700, exist_ok=True)
    if os.path.realpath(__file__) != BIN:
        shutil.copyfile(__file__, BIN)
    os.chmod(BIN, 0o755)
    write(TOOL, open(os.path.realpath(__file__), 'rb').read(), 0o755)
    for name, text in units(db, url, ips).items():
        write('/etc/systemd/system/' + name, text)
    run('systemctl', 'daemon-reload')
    run('systemctl', 'enable', UNIT + '.service')
    print('3/6 Загружаю приложение с GitHub', flush=True)
    if os.path.exists(LIB + '/srv/current'):
        run('systemctl', 'restart', UNIT + '.service')
    update()
    if not healthy():
        stop(f'Сервер приложения не отвечает. Введите: sudo journalctl -u {UNIT} -n 20 --no-pager')
    if not A.get('db', True):
        print('4/6 Записываю адреса магазинов')
        stores()
    elif print('4/6 Переношу данные') or kv('mode') == 'live':
        print('    Приложение уже работает здесь. Данные не меняю.')
    else:
        sync()
    run('systemctl', 'enable', '--now', UNIT + '-update.timer', UNIT + '-keep.timer', *([UNIT + '-copy.timer'] if A.get('db', True) else []))
    if A.get('db', True):
        backup('после установки')
    print(f'5/6 Открываю адрес {A["path"]}')
    if not ours():
        serve(not A.get('db', True) and not handlers()[0])
    print('6/6 Проверяю адрес. Первый раз это занимает до двух минут', flush=True)
    wait_answer(url)
    bot_link()
    print()
    status()


def live():
    print(f'\n===== {A["title"]} =====')
    ts_ready()
    if kv('mode') != 'live':
        print('1/3 Переношу последние данные')
        sync(live=True)
        backup('перед переключением')
    print('2/3 Открываю адрес для всех')
    if not (ours() and handlers()[1]):
        serve(True)
    print('3/3 Проверяю адрес', flush=True)
    wait_answer(base_url())
    bot_link()
    print()
    status()


def update():
    if subprocess.run(['systemctl', 'start', UNIT + '-update.service'], capture_output=True).returncode:
        stop('Загрузка не удалась.\n' + run('journalctl', '-u', UNIT + '-update.service', '-n', '10', '-o', 'cat', '--no-pager', check=False))


def secret():
    if APP != 'bot':
        stop('Этой команды нет.')
    v = getpass.getpass('Вставьте токен бота Telegram. Экран не показывает текст: ').strip()
    if not re.fullmatch(r'\d+:[\w-]{30,}', v):
        stop('Текст имеет неверный вид. Ничего не сохранено.')
    write(SECRETS, f'TELEGRAM_BOT_TOKEN={v}\n', 0o600)
    run('systemctl', 'restart', UNIT + '.service')
    print('Сохранено.' if healthy() else 'Сервер не отвечает. Пришлите снимок этого текста.')


def lid():
    r = run('systemd-analyze', 'cat-config', 'systemd/logind.conf', check=False)
    v = dict(re.findall(r'^\s*(HandleLidSwitch\w*)\s*=\s*(\S+)', r, re.M))
    return v.get('HandleLidSwitchExternalPower', v.get('HandleLidSwitch', 'suspend'))


def status():
    if not installed(APP):
        print(f'{A["title"]}: не стоит. Команда: sudo {CMD} install')
        return
    url, mode = base_url(), kv('mode')
    on = run('systemctl', 'is-active', UNIT + '.service', check=False).strip() == 'active'
    res = f'остановлено. Команда: sudo {CMD} start' if not on else answer(url) if ours() else 'адрес не открыт'
    print(f'{A["title"]}: ' + ('ГОТОВО' if res is True else 'НЕ ОТВЕЧАЕТ: ' + str(res)))
    print(f'  Адрес:  {url}/' if A['repo'] else '  Адрес:  не нужен, бот пишет в Telegram')
    print('  Режим:  ' + {'live': 'рабочий, ОТКРЫТ ДЛЯ ВСЕХ' if handlers()[1] else 'рабочий, закрыт для других', 'check': 'проверка, виден только в вашей сети Tailscale'}.get(mode, 'данных ещё нет'))
    if not A.get('db', True):
        s = json.load(open(DATA + '/stores.json')) if os.path.exists(DATA + '/stores.json') else {}
        print('  База:   не нужна. Входы и черновики хранит телефон.')
        print('  Магазины на этом ноутбуке: ' + (', '.join({'jasmin': '«Жасмин»', 'rise': 'Rise', 'wlc': 'WoodLasercut'}[x] for x in s) or 'ещё нет'))
        return
    print(f'  База:   {USER}, только для этого приложения.' + ''.join(f' {n}: {psql(f"select count(*) from {t};")}.' for n, t in A['count']))
    last = (copies() or [''])[0]
    print('  Копия:  каждый день' + (', последняя ' + re.sub(r'^(\d+)-(\d+)-(\d+)_(\d+)-(\d+)-\d+$', r'\3.\2.\1 \4:\5', last) if last else ''))


def switch(on):
    unit_port()
    run('systemctl', 'enable' if on else 'disable', '--now', UNIT + '.service')
    if on:
        healthy()
    status()


def remove():
    if installed(APP) and A.get('db', True) and pg_port():
        backup('до удаления')
    if shutil.which('tailscale') and ours():
        public = handlers()[1]
        run('tailscale', 'funnel' if public else 'serve', f'--https={PORT}', '--set-path=' + A['path'], 'off')
    for u in (f'{UNIT}-keep.timer', f'{UNIT}-update.timer', f'{UNIT}-copy.timer', f'{UNIT}-keep.service', f'{UNIT}-update.service', f'{UNIT}-copy.service', f'{UNIT}.service'):
        run('systemctl', 'disable', '--now', u, check=False)
        if os.path.exists('/etc/systemd/system/' + u):
            os.unlink('/etc/systemd/system/' + u)
    run('systemctl', 'daemon-reload')
    for p in (f'/var/lib/private/shop-{APP}-fetch', LIB):
        shutil.rmtree(p, ignore_errors=True)
    if os.path.islink(STAGE):
        os.unlink(STAGE)
    print(f'{A["title"]}: приложение убрано. Другие приложения и сайты не изменены.')
    if A.get('db', True):
        print(f'Данные остались: база {USER}, фото в {DATA}, копии в {COPIES}.')


def main():
    use(ONE)
    cmd, args = (sys.argv[1:] or ['status'])[0], sys.argv[2:]
    if not A.get('db', True) and cmd in ('sync', 'live', 'backup', 'backups', 'restore'):
        stop('Это приложение не имеет базы. Команда не нужна.')
    todo = {'install': install, 'status': status, 'sync': lambda: (sync(), status()), 'live': live, 'update': lambda: (update(), status()), 'backup': backup, 'fetch': fetch, 'apply': apply, 'keep': keep, 'secret': secret,
            'start': lambda: switch(True), 'stop': lambda: switch(False), 'backups': backups, 'remove': remove, 'restore': lambda: restore(*args[:1])}.get(cmd)
    if not todo:
        stop('Команды: install, status, sync, live, update, start, stop, backup, backups, restore, remove')
    if cmd != 'fetch' and os.geteuid():
        stop(f'Введите команду с sudo: sudo {CMD} {cmd}')
    os.umask(0o022)
    signal.signal(signal.SIGHUP, signal.SIG_IGN)  # связь с телефоном прервалась: работа идёт дальше
    todo()
    if cmd in ('install', 'status', 'live') and lid() != 'ignore':
        print('\nВнимание: ноутбук может уснуть с закрытой крышкой. Не закрывайте крышку.')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace', line_buffering=True)
    main()
