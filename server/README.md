# Backend for my personal website

## Quickstart

Dependencies are managed with [uv](https://docs.astral.sh/uv/). Install it once:

```
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Then start the backend for local development:

```
cd server
uv sync
uv run uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

`uv sync` creates `server/.venv` with the Python version in `.python-version` and the exact packages in `uv.lock`.

## Managing dependencies

```
uv add <package>       # add a dependency (updates pyproject.toml and uv.lock)
uv remove <package>    # remove one
uv lock --upgrade      # upgrade everything within the version ranges
```

Commit `pyproject.toml` and `uv.lock` together.

## Production

On EC2, `deploy.sh` runs `uv sync --frozen --no-dev`, which installs exactly what `uv.lock` pins and fails rather than changing it. The systemd service runs:

```
/home/ec2-user/website/server/.venv/bin/gunicorn -w 2 -k uvicorn.workers.UvicornWorker main:app --bind 0.0.0.0:8000
```
