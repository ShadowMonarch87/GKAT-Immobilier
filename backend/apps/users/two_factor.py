"""
Double authentification TOTP pour GKAT Immobilier.

Flux complet :
  1. POST /api/auth/2fa/setup/       → génère secret + URI QR code
  2. POST /api/auth/2fa/confirm/     → vérifie le premier code + active la 2FA
  3. POST /api/auth/login/           → si 2FA active, retourne requires_2fa=True
  4. POST /api/auth/2fa/verify/      → vérifie le code TOTP → retourne les vrais tokens
  5. POST /api/auth/2fa/disable/     → désactive la 2FA (code requis)
  6. GET  /api/auth/2fa/codes/       → voir les codes de secours restants
  7. POST /api/auth/2fa/codes/regen/ → régénérer les codes de secours
"""
import json
import qrcode
import qrcode.image.svg
from io import BytesIO
import base64

from rest_framework import serializers, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from drf_spectacular.utils import extend_schema, OpenApiExample

from .models import Utilisateur


# ── Helpers ───────────────────────────────────────────────────────────────────

def _generer_qr_base64(uri: str) -> str:
    """Génère un QR code PNG en base64 à partir de l'URI otpauth://."""
    qr = qrcode.QRCode(version=1, box_size=6, border=4)
    qr.add_data(uri)
    qr.make(fit=True)
    img = qr.make_image(fill_color='black', back_color='white')
    buf = BytesIO()
    img.save(buf, format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


def _tokens_pour_user(user):
    """Génère access + refresh JWT avec claims personnalisés."""
    refresh = RefreshToken.for_user(user)
    refresh['role'] = user.role
    refresh['email'] = user.email
    refresh['full_name'] = user.get_full_name()
    refresh['2fa_verified'] = True
    return {'access': str(refresh.access_token), 'refresh': str(refresh)}


# ── Serializers ───────────────────────────────────────────────────────────────

class Setup2FASerializer(serializers.Serializer):
    """Retourné lors de la configuration 2FA."""
    secret = serializers.CharField(read_only=True)
    uri = serializers.CharField(read_only=True)
    qr_code = serializers.CharField(read_only=True, help_text='QR code PNG encodé base64')
    codes_secours = serializers.ListField(child=serializers.CharField(), read_only=True)


class Confirm2FASerializer(serializers.Serializer):
    code_totp = serializers.CharField(max_length=6, min_length=6, help_text='Code à 6 chiffres de votre app')

    def validate_code_totp(self, value):
        user = self.context['request'].user
        if not user.totp_secret:
            raise serializers.ValidationError('Aucun secret TOTP configuré. Appelez /2fa/setup/ d\'abord.')
        if not user.verifier_code_totp(value):
            raise serializers.ValidationError('Code TOTP invalide ou expiré.')
        return value


class Verify2FASerializer(serializers.Serializer):
    """
    Appelé après un login retournant requires_2fa=True.
    Le token temporaire est passé en Authorization: Bearer <temp_token>.
    """
    code = serializers.CharField(max_length=8, help_text='Code TOTP (6 chiffres) ou code de secours (8 hex)')

    def validate_code(self, value):
        user = self.context['user']
        # Essai code TOTP
        if len(value) == 6 and value.isdigit():
            if user.verifier_code_totp(value):
                return value
            raise serializers.ValidationError('Code TOTP invalide.')
        # Essai code de secours
        if user.utiliser_code_secours(value):
            return value
        raise serializers.ValidationError('Code invalide (TOTP ou code de secours).')


class Disable2FASerializer(serializers.Serializer):
    code_totp = serializers.CharField(max_length=6)
    mot_de_passe = serializers.CharField()

    def validate(self, attrs):
        user = self.context['request'].user
        if not user.check_password(attrs['mot_de_passe']):
            raise serializers.ValidationError({'mot_de_passe': 'Mot de passe incorrect.'})
        if not user.verifier_code_totp(attrs['code_totp']):
            raise serializers.ValidationError({'code_totp': 'Code TOTP invalide.'})
        return attrs


# ── Views ─────────────────────────────────────────────────────────────────────

@extend_schema(tags=['auth'])
class Setup2FAView(APIView):
    """
    **Étape 1** — Initialise la 2FA pour l'utilisateur connecté.
    Génère un secret TOTP et retourne :
    - `secret` : à stocker dans l'app authentificateur
    - `uri` : URI otpauth:// standard
    - `qr_code` : image PNG base64 à afficher
    - `codes_secours` : 8 codes à usage unique à conserver précieusement

    ⚠️ La 2FA n'est pas encore active — appeler `/2fa/confirm/` ensuite.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        secret, codes = user.generer_totp_secret()
        uri = user.get_totp_uri()
        return Response({
            'secret': secret,
            'uri': uri,
            'qr_code': _generer_qr_base64(uri),
            'codes_secours': codes,
            'message': 'Scannez le QR code avec Google Authenticator ou Authy, puis appelez /2fa/confirm/ avec le code généré.',
        })


@extend_schema(tags=['auth'])
class Confirm2FAView(APIView):
    """
    **Étape 2** — Confirme que l'app authentificateur est bien configurée.
    Envoyer le code à 6 chiffres affiché par l'app.
    Active définitivement la 2FA.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = Confirm2FASerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.deux_facteurs_actif = True
        user.totp_confirmed = True
        user.save(update_fields=['deux_facteurs_actif', 'totp_confirmed'])
        return Response({
            'detail': '2FA activée avec succès. Conservez vos codes de secours en lieu sûr.',
            'deux_facteurs_actif': True,
        })


@extend_schema(tags=['auth'])
class Verify2FAView(APIView):
    """
    **Étape 3** — Après un login avec 2FA requise.
    Le login retourne `{ "requires_2fa": true, "temp_token": "..." }`.
    Passer `temp_token` en Authorization + le code TOTP ici pour obtenir les vrais tokens.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        # Le temp_token est déjà vérifié par JWTAuthentication
        # Il faut vérifier qu'il s'agit bien d'un token temporaire
        user = request.user
        if not user.deux_facteurs_actif:
            return Response({'detail': 'La 2FA n\'est pas activée sur ce compte.'}, status=400)

        serializer = Verify2FASerializer(data=request.data, context={'user': user})
        serializer.is_valid(raise_exception=True)

        tokens = _tokens_pour_user(user)
        return Response({
            'detail': 'Authentification 2FA réussie.',
            **tokens,
            'user': {
                'id': user.id,
                'email': user.email,
                'role': user.role,
                'full_name': user.get_full_name(),
                'deux_facteurs_actif': user.deux_facteurs_actif,
            }
        })


@extend_schema(tags=['auth'])
class Disable2FAView(APIView):
    """Désactiver la 2FA (mot de passe + code TOTP requis)."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = Disable2FASerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.deux_facteurs_actif = False
        user.totp_confirmed = False
        user.totp_secret = ''
        user.codes_secours = ''
        user.save(update_fields=['deux_facteurs_actif', 'totp_confirmed', 'totp_secret', 'codes_secours'])
        return Response({'detail': '2FA désactivée avec succès.'})


@extend_schema(tags=['auth'])
class CodesSecoursView(APIView):
    """
    GET  — Voir le nombre de codes de secours restants.
    POST — Régénérer les 8 codes de secours (code TOTP requis).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        codes = json.loads(user.codes_secours or '[]')
        return Response({
            'nb_codes_restants': len(codes),
            'deux_facteurs_actif': user.deux_facteurs_actif,
        })

    def post(self, request):
        """Régénère les codes de secours."""
        user = request.user
        code_totp = request.data.get('code_totp')
        if not code_totp or not user.verifier_code_totp(code_totp):
            return Response({'detail': 'Code TOTP invalide.'}, status=400)
        import secrets
        codes = [secrets.token_hex(4).upper() for _ in range(8)]
        user.codes_secours = json.dumps(codes)
        user.save(update_fields=['codes_secours'])
        return Response({
            'detail': 'Codes de secours régénérés. Conservez-les en lieu sûr.',
            'codes_secours': codes,
        })


@extend_schema(tags=['auth'])
class Statut2FAView(APIView):
    """Statut 2FA de l'utilisateur connecté."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        codes = json.loads(user.codes_secours or '[]')
        return Response({
            'deux_facteurs_actif': user.deux_facteurs_actif,
            'totp_confirmed': user.totp_confirmed,
            'nb_codes_secours_restants': len(codes),
        })
