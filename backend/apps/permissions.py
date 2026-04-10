"""
Permissions personnalisées partagées entre toutes les apps.
"""
from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsAdminRole(BasePermission):
    """Réservé aux utilisateurs avec role=ADMIN ou is_staff=True."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and (
            request.user.is_staff or request.user.role == 'ADMIN'
        )


class IsProprietaire(BasePermission):
    """Réservé aux propriétaires."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'PROPRIETAIRE'


class IsProprietaireOrAdmin(BasePermission):
    """Propriétaire ou Admin."""
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        return request.user.role in ('PROPRIETAIRE', 'ADMIN') or request.user.is_staff


class IsOwnerOrAdmin(BasePermission):
    """L'objet doit appartenir à l'utilisateur, ou l'utilisateur est admin."""
    def has_object_permission(self, request, view, obj):
        if request.user.is_staff or request.user.role == 'ADMIN':
            return True
        # Supporte les objets avec .proprietaire, .client, .ouvert_par, .user
        owner = getattr(obj, 'proprietaire', None) or \
                getattr(obj, 'client', None) or \
                getattr(obj, 'ouvert_par', None) or \
                getattr(obj, 'user', None)
        return owner == request.user


class ReadOnly(BasePermission):
    """Lecture seule pour les non-authentifiés."""
    def has_permission(self, request, view):
        return request.method in SAFE_METHODS


class IsAuthenticatedOrReadOnly(BasePermission):
    """Lecture publique, écriture authentifiée."""
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return request.user and request.user.is_authenticated
