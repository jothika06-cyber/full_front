# CivicPulse

CivicPulse lets residents report neighborhood issues and lets administrators review complaints and update their status.

## Local development

Install the backend dependencies from `civic_pulse\bakends\backend`:

```powershell
$env:DJANGO_ENV = "development"
..\env\Scripts\python.exe -m pip install -r requirements.txt
..\env\Scripts\python.exe manage.py migrate
..\env\Scripts\python.exe manage.py runserver
```

In another terminal, start the frontend from `civic_pulse\frontends\react-frontend`:

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

The local defaults use SQLite, the Django development server, and the API at `http://127.0.0.1:8000`.
The example frontend environment leaves `VITE_API_BASE_URL` empty so local development uses that default.

## Production deployment

This project is configured for a separately hosted React frontend and Django API. Supply these environment variables to the API service:

| Variable | Required value |
| --- | --- |
| `DJANGO_ENV` | `production` |
| `DJANGO_DEBUG` | `False` |
| `DJANGO_SECRET_KEY` | Newly generated, private Django secret |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated API host names, without schemes |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins, including `https://` |
| `CSRF_TRUSTED_ORIGINS` | Comma-separated trusted origins, including `https://` |
| `DB_ENGINE` | `django.db.backends.postgresql` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` | Credentials for a persistent PostgreSQL service |
| `DB_PORT` | PostgreSQL port (usually `5432`) |
| `MEDIA_ROOT` | Path on persistent storage for complaint photos |

Generate a fresh Django secret from the backend folder:

```powershell
..\env\Scripts\python.exe -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Never commit production secrets or reuse the development key. Set the frontend's `VITE_API_BASE_URL` to the public API origin (for example, `https://api.example.com`) **when building**; Vite embeds it in the frontend bundle. Configure the API CORS and CSRF origins for your actual frontend/backend domains.

Run backend deployment commands from `civic_pulse\bakends\backend` after configuring the environment:

```sh
python -m pip install -r requirements.txt
python manage.py check --deploy
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py createsuperuser
gunicorn backend.wsgi:application --bind 0.0.0.0:$PORT
```

Build the frontend from `civic_pulse\frontends\react-frontend` with the production API URL configured:

```sh
npm ci
npm run lint
npm run build
```

Deploy the generated `dist/` directory to a static frontend host. Terminate TLS at the host or reverse proxy and forward the `X-Forwarded-Proto` header. Keep complaint uploads on persistent storage and configure the API host or object storage to serve `MEDIA_URL` (`/media/`) from that storage; for multi-instance deployments, use shared object storage rather than a local disk. The API serves static Django admin assets with WhiteNoise.

Create administrator accounts with `python manage.py createsuperuser`; public registration only creates resident accounts.

## Tests

Run frontend checks from `react-frontend`:

```powershell
npm run lint
$env:VITE_API_BASE_URL = "http://127.0.0.1:8000"
npm run build
```

Run backend API tests from `bakends\backend`:

```powershell
$env:DJANGO_ENV = "development"
..\env\Scripts\python.exe manage.py test members
```
