# MetricRaw Django Backend

## Setup
1. Create MySQL database: `CREATE DATABASE metricraw CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
2. `python -m venv venv`
3. Activate venv.
4. `pip install -r requirements.txt`
5. Copy `.env.example` to `.env` and set DB credentials.
6. `python manage.py migrate`
7. `python manage.py createsuperuser`
8. `python seed.py`
9. `python manage.py runserver`

## Production deployment

Deploy `metricraw_backend` as a Python web service (service root: `metricraw_backend`) and `metricraw-frontend` as a static site (service root: `metricraw-frontend`), or serve the built frontend from your chosen host. Do not use Django's `runserver` in production.

Backend build/install command: `pip install -r requirements.txt`
Backend start command: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`
Before serving traffic, run: `python manage.py migrate && python manage.py collectstatic --noinput`

Set these backend environment variables in the hosting dashboard (do not commit production `.env` files):

- `DEBUG=False`
- `SECRET_KEY`: a unique, randomly generated secret
- `ALLOWED_HOSTS`: comma-separated backend hostnames, without `https://`
- `CORS_ALLOWED_ORIGINS`: comma-separated frontend origins, including `https://`
- `CSRF_TRUSTED_ORIGINS`: frontend origins if using Django admin/session CSRF across origins
- `DATABASE_URL`: PostgreSQL URL supplied by the host, or set `DB_ENGINE`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`
- `GOOGLE_CLIENT_ID`: optional; configure the same OAuth client ID in the frontend build environment
- `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL`: optional; the fitness chat has a fallback when these are unset

Generate a secret key with `python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"` after installing the backend requirements.

The backend settings reject production startup if the secret key, allowed hosts, or database configuration is missing. HTTPS redirect and secure cookies are enabled when `DEBUG=False`; set `SECURE_SSL_REDIRECT=False` only if the application host itself cannot handle forwarded HTTPS correctly. Enable HSTS only after HTTPS is working for every relevant hostname by setting `SECURE_HSTS_SECONDS`.

Frontend build command: `npm ci && npm run build`; publish the `dist` directory. Set `VITE_API_URL` to the backend origin and `VITE_GOOGLE_CLIENT_ID` if Google sign-in is enabled. These `VITE_` values are public and are embedded in the browser bundle, so never put private API keys in them. Configure the frontend host to rewrite application routes to `index.html` for React Router.

## Google sign-in
Create a Google OAuth 2.0 Web client ID in Google Cloud. Add its client ID to `GOOGLE_CLIENT_ID` in the backend `.env` and `VITE_GOOGLE_CLIENT_ID` in the frontend `.env`; both values must match. Add the frontend origins (for example `http://localhost:5173`) to the OAuth client's authorized JavaScript origins, then install requirements so `google-auth` is available.

## JWT
POST `/api/auth/login/` with username/password. Use `Authorization: Bearer ACCESS_TOKEN`.

## Main endpoints
POST `/api/register/`
GET/PUT `/api/profile/`
GET/POST `/api/goals/`
GET `/api/exercises/`
POST `/api/workouts/generate/`
GET `/api/workouts/`
GET/POST `/api/progress/`
GET `/api/progress/summary/`
POST `/api/ai/chat/`
POST `/api/nutrition/suggestions/`
GET `/api/products/`
GET `/api/cart/`
POST `/api/cart/items/`
POST `/api/orders/create/`
GET/POST `/api/recommendations/`

The AI chat endpoint works with a rule-based fallback. If `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` are configured, it attempts an OpenAI-compatible chat endpoint. Never expose the API key to React.
