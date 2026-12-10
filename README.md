# Personal Website

Creating a personal website for myself here. Link: [mattychoi.com](mattychoi.com)

### Project Structure

```
personal-website/
│
├── client/                        # React app
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Chat.jsx
│   │   │   ├── Layout.jsx
│   │   │   └── Navbar.jsx
│   │   │
│   │   ├── pages/
│   │   │   ├── Home.jsx
│   │   │   ├── Projects.jsx
│   │   │   └── About.jsx
│   │   │
│   │   ├── api/
│   │   │   └── client.js          # API wrapper
│   │   │
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── .env.production
│   ├── package.json
│   └── vite.config.js (or CRA config)
│
├── server/
│   ├── app/
│   │   ├── main.py                # FastAPI entry
│   │   │
│   │   ├── core/
│   │   │   ├── config.py          # Env settings
│   │   │   └── security.py
│   │   │
│   │   ├── api/
│   │   │   ├── routes/
│   │   │   │   └── chat.py
│   │   │   └── deps.py
│   ├── pyproject.toml            # uv project (deps + Python version)
│   ├── uv.lock
│   ├── .env
│   └── gunicorn_conf.py
│
├── nginx/
│   └── nginx.conf
│
├── deploy.sh
│
├── .gitignore
└── README.md
```