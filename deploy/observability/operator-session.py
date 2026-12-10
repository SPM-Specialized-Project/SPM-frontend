"""Encrypt a temporary Grafana login cookie for an operator's public key.

The admin password never leaves this host. Only an RSA OAEP encrypted session is
uploaded. The private key remains on the operator computer, outside this repo.
"""
import http.cookiejar
import json
from pathlib import Path
import subprocess
import sys
import urllib.request

settings = dict(line.split('=', 1) for line in
                Path('/etc/spm-observability/grafana.env').read_text().splitlines()
                if '=' in line and not line.startswith('#'))
jar = http.cookiejar.CookieJar()
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
request = urllib.request.Request(
    'http://127.0.0.1:3101/observation/grafana/login',
    data=json.dumps({'user': settings.get('GRAFANA_ADMIN_USER', 'admin'),
                     'password': settings['GRAFANA_ADMIN_PASSWORD']}).encode(),
    headers={'Content-Type': 'application/json'})
with client.open(request, timeout=20) as response:
    if response.status != 200:
        raise RuntimeError('Grafana operator login failed')
session = next(cookie.value for cookie in jar if cookie.name == 'grafana_session')
subprocess.run(['openssl', 'pkeyutl', '-encrypt', '-pubin', '-inkey', sys.argv[1],
                '-pkeyopt', 'rsa_padding_mode:oaep', '-pkeyopt', 'rsa_oaep_md:sha256',
                '-out', sys.argv[2]], input=session.encode(), check=True)
Path(sys.argv[2]).chmod(0o644)
print('Prepared encrypted browser session; no password or plaintext cookie exported.')
