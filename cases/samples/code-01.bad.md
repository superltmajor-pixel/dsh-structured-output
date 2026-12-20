```py
import json
from pathlib import Path

def load(path):
    raw = Path(path).read_text()
    data = json.loads(raw)
    timeout = data['timeout']
    retries = data['retries']
    host = data['host']
    port = data['port']
    user = data['user']
    password = data['password']
    database = data['database']
    return {
        'timeout': timeout,
        'retries': retries,
        'host': host,
        'port': port,
        'user': user,
        'password': password,
        'database': database,
    }
```
