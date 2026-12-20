在 `parser.py:40` 读 `config['timeout']` 前，字典里没有这个键。先打印 `config.keys()` 看实际字段，再用 `config.get('timeout', 30)` 兜底；建议同时确认上游是否漏传该字段。

```py
value = config.get('timeout', 30)
```
