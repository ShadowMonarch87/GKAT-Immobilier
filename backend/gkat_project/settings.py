from pathlib import Path
from datetime import timedelta
import os
import sys
# reload trigger

# Ensure the backend root is in sys.path so 'apps.*' packages are found
_backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)


BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', 'django-insecure-change-in-production-use-env-var')
DEBUG = os.environ.get('DEBUG', 'True') == 'True'
ALLOWED_HOSTS = os.environ.get('ALLOWED_HOSTS', '*').split(',')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third-party
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'drf_spectacular',
    'django_filters',

    # Apps métier
    'apps.users',
    'apps.biens',
    'apps.visites',
    'apps.contrats',
    'apps.documents',
    'apps.transactions',
    'apps.avis',
    'apps.litiges',
   
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'gkat_project.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'gkat_project.wsgi.application'

# ─── MySQL Database ────────────────────────────────────────────────────────────
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.mysql',
        'NAME': os.environ.get('DB_NAME', 'immo_db'),
        'USER': os.environ.get('DB_USER', 'root'),
        'PASSWORD': os.environ.get('DB_PASSWORD', 'twilight007light'),
        'HOST': os.environ.get('DB_HOST', 'localhost'),
        'PORT': os.environ.get('DB_PORT', '3306'),
        'OPTIONS': {
            'charset': 'utf8mb4',
            'init_command': "SET sql_mode='STRICT_TRANS_TABLES'",
        },
    }
}

AUTH_USER_MODEL = 'users.Utilisateur'

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# ─── Django REST Framework ─────────────────────────────────────────────────────
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 12,
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
    ],
}

# ─── JWT Configuration ─────────────────────────────────────────────────────────
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
}

# ─── CORS ──────────────────────────────────────────────────────────────────────
CORS_ALLOWED_ORIGINS = os.environ.get(
    'CORS_ALLOWED_ORIGINS',
    'http://localhost:3000,http://localhost:5173,http://localhost:8080'
).split(',')
CORS_ALLOW_CREDENTIALS = True

# ─── drf-spectacular (Swagger / OpenAPI) ───────────────────────────────────────
SPECTACULAR_SETTINGS = {
    'TITLE': 'GKAT Immobilier API',
    'DESCRIPTION': 'API REST pour la plateforme de vente et location immobilière GKAT Immobilier.',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'COMPONENT_SPLIT_REQUEST': True,
    'TAGS': [
        {'name': 'auth',         'description': 'Authentification JWT'},
        {'name': 'users',        'description': 'Utilisateurs & profils'},
        {'name': 'biens',        'description': 'Biens immobiliers'},
        {'name': 'photos',       'description': 'Photos des biens'},
        {'name': 'favoris',      'description': 'Favoris des clients'},
        {'name': 'contrats',     'description': 'Contrats de vente et location'},
        {'name': 'transactions', 'description': 'Paiements, commissions, reversements, factures'},
        {'name': 'visites',      'description': 'Visites'},
        {'name': 'documents',    'description': 'Documents'},
        {'name': 'litiges',      'description': 'Litiges'},
        {'name': 'avis',         'description': 'Avis & notations des biens (1-5 étoiles)'},
        {'name': 'profils',      'description': 'Profils utilisateurs (public + privé + avatar + stats)'},
    ],
}

# ─── Internationalisation ──────────────────────────────────────────────────────
LANGUAGE_CODE = 'fr-fr'
TIME_ZONE = 'Europe/Paris'
USE_I18N = True
USE_TZ = True

# ─── Fichiers statiques & médias ───────────────────────────────────────────────
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# Créer le dossier media automatiquement s'il n'existe pas
import pathlib
pathlib.Path(MEDIA_ROOT).mkdir(parents=True, exist_ok=True)

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# ─── Paramètres métier ─────────────────────────────────────────────────────────
COMMISSION_TAUX = float(os.environ.get('COMMISSION_TAUX', '0.10'))
NB_PHOTOS_GRATUITES = int(os.environ.get('NB_PHOTOS_GRATUITES', '3'))
PRIX_DEBLOCAGE_PHOTOS = float(os.environ.get('PRIX_DEBLOCAGE_PHOTOS', '6500'))

# ─── 2FA TOTP ─────────────────────────────────────────────────────────────────
# Chaque utilisateur peut activer la 2FA TOTP (Google Authenticator, Authy…)
# Le secret est chiffré en base par le champ totp_secret (CharField).
# En production, envisagez django-encrypted-model-fields pour chiffrer ce champ.

# ─── Stripe ───────────────────────────────────────────────────────────────────
STRIPE_SECRET_KEY = os.environ.get('STRIPE_SECRET_KEY', '')       # sk_live_... ou sk_test_...
STRIPE_PUBLISHABLE_KEY = os.environ.get('STRIPE_PUBLISHABLE_KEY', '')  # pk_live_... ou pk_test_...
STRIPE_WEBHOOK_SECRET = os.environ.get('STRIPE_WEBHOOK_SECRET', '')    # whsec_...

# Stripe test cards :
#   Succès  : 4242 4242 4242 4242
#   3D Secure : 4000 0025 0000 3155
#   Refus   : 4000 0000 0000 9995
