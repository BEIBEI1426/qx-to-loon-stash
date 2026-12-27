#!/usr/bin/env python3
"""校验仓库里所有 .stoverride 的结构：YAML 可解析、字段类型正确、脚本引用有对应 provider。

用法:
    python scripts/check_overrides.py            # 结构校验
    python scripts/check_overrides.py --network  # 额外检查 provider URL 是否可访问
"""
import glob
import os
import sys
import urllib.request

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REQUIRED = ['name']
SCRIPT_TYPES = {'request', 'response'}


def check_file(path, network=False):
    errs = []
    try:
        data = yaml.safe_load(open(path, encoding='utf-8'))
    except Exception as e:
        return [f'YAML 解析失败: {e}']
    if not isinstance(data, dict):
        return ['根节点不是映射']

    for k in REQUIRED:
        if not data.get(k):
            errs.append(f'缺少 {k}')

    http = data.get('http') or {}
    if not isinstance(http, dict):
        errs.append('http 段不是映射')
        http = {}

    providers = data.get('script-providers') or {}
    if not isinstance(providers, dict):
        errs.append('script-providers 不是映射')
        providers = {}

    for key in ('mitm', 'url-rewrite', 'header-rewrite', 'body-rewrite'):
        v = http.get(key)
        if v is not None and not isinstance(v, list):
            errs.append(f'http.{key} 应为列表')

    scripts = http.get('script') or []
    if not isinstance(scripts, list):
        errs.append('http.script 应为列表')
        scripts = []
    for i, s in enumerate(scripts):
        if not isinstance(s, dict):
            errs.append(f'script[{i}] 不是映射')
            continue
        name = s.get('name')
        if not name:
            errs.append(f'script[{i}] 缺少 name')
        elif name not in providers:
            errs.append(f'script[{i}] 的 name={name} 在 script-providers 里不存在')
        if s.get('type') not in SCRIPT_TYPES:
            errs.append(f'script[{i}] type 应为 request/response，实为 {s.get("type")}')
        if not s.get('match'):
            errs.append(f'script[{i}] 缺少 match')

    cron = (data.get('cron') or {}).get('script') or []
    for i, c in enumerate(cron):
        n = c.get('name')
        if n not in providers:
            errs.append(f'cron[{i}] 的 name={n} 在 script-providers 里不存在')
        if not c.get('cron'):
            errs.append(f'cron[{i}] 缺少 cron 表达式')

    mocks = data.get('mock') or []
    if mocks and not isinstance(mocks, list):
        errs.append('mock 应为列表')
    for i, mk in enumerate(mocks if isinstance(mocks, list) else []):
        if not isinstance(mk, dict) or not mk.get('match'):
            errs.append(f'mock[{i}] 缺少 match')

    if network:
        for name, p in providers.items():
            url = (p or {}).get('url')
            if not isinstance(url, str) or not url.startswith('https://'):
                errs.append(f'provider {name} 的 url 不是 https')
                continue
            try:
                req = urllib.request.Request(url, method='GET', headers={'User-Agent': 'check-overrides'})
                with urllib.request.urlopen(req, timeout=20) as r:
                    if r.status != 200:
                        errs.append(f'provider {name} 返回 {r.status}')
            except Exception as e:
                errs.append(f'provider {name} 不可访问: {e}')

    return errs


def main():
    network = '--network' in sys.argv
    files = sorted(
        glob.glob(os.path.join(ROOT, 'stash', '*.stoverride'))
        + glob.glob(os.path.join(ROOT, 'docs', 'stash', '*.stoverride'))
    )
    if not files:
        print('没有找到任何 .stoverride')
        return 1

    bad = 0
    for f in files:
        errs = check_file(f, network)
        if errs:
            bad += 1
            print(f'\n✗ {os.path.relpath(f, ROOT)}')
            for e in errs:
                print(f'    - {e}')
    print(f'\n检查 {len(files)} 个覆写，{len(files) - bad} 通过，{bad} 有问题')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
