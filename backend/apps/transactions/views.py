from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema

from .models import PaiementClient, Commission, ReversementProprietaire, AchatPhoto, Abonnement
from .serializers import (
    PaiementClientSerializer, PaiementCreateSerializer,
    CommissionSerializer, ReversementSerializer,
    AchatPhotoSerializer, AchatPhotoCreateSerializer,
    AbonnementSerializer,
)
from apps.permissions import IsAdminRole


# ── Paiements ─────────────────────────────────────────────────────────────────

@extend_schema(tags=['transactions'])
class PaiementListCreateView(generics.ListCreateAPIView):
    """
    GET  — Mes paiements (ou tous pour l'admin).
    POST — Initier un paiement (génère commission + reversement + facture automatiquement).
    """
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return PaiementCreateSerializer
        return PaiementClientSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return PaiementClient.objects.all().select_related('client', 'bien')
        return PaiementClient.objects.filter(client=user).select_related('bien')


@extend_schema(tags=['transactions'])
class PaiementDetailView(generics.RetrieveAPIView):
    """Détail d'un paiement avec facture, commission et reversement."""
    serializer_class = PaiementClientSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return PaiementClient.objects.all()
        return PaiementClient.objects.filter(client=user)


# ── Commissions (Admin) ───────────────────────────────────────────────────────

@extend_schema(tags=['transactions'])
class CommissionListView(generics.ListAPIView):
    """[Admin] Liste de toutes les commissions."""
    serializer_class = CommissionSerializer
    permission_classes = [IsAdminRole]
    queryset = Commission.objects.all().select_related('paiement')


@extend_schema(tags=['transactions'])
class PreleveCommissionView(APIView):
    """[Admin] Marquer une commission comme prélevée."""
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        from django.utils import timezone
        try:
            commission = Commission.objects.get(pk=pk)
        except Commission.DoesNotExist:
            return Response({'detail': 'Commission introuvable.'}, status=404)
        commission.statut = 'PRELEVEE'
        commission.date_prelevement = timezone.now().date()
        commission.save()
        return Response({'detail': 'Commission prélevée.', 'montant': str(commission.montant)})


# ── Reversements (Admin) ──────────────────────────────────────────────────────

@extend_schema(tags=['transactions'])
class ReversementListView(generics.ListAPIView):
    """[Admin] Liste des reversements aux propriétaires."""
    serializer_class = ReversementSerializer
    permission_classes = [IsAdminRole]
    queryset = ReversementProprietaire.objects.all().select_related('proprietaire', 'paiement')


@extend_schema(tags=['transactions'])
class ExecuterReversementView(APIView):
    """[Admin] Exécuter un reversement propriétaire."""
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        from django.utils import timezone
        try:
            reversement = ReversementProprietaire.objects.get(pk=pk)
        except ReversementProprietaire.DoesNotExist:
            return Response({'detail': 'Reversement introuvable.'}, status=404)
        reversement.statut = 'EFFECTUE'
        reversement.date_reversement = timezone.now().date()
        reversement.save()
        return Response({
            'detail': 'Reversement effectué.',
            'montant_net': str(reversement.montant_net),
            'proprietaire': reversement.proprietaire.get_full_name(),
        })


# ── Achat photos ──────────────────────────────────────────────────────────────

@extend_schema(tags=['transactions'])
class AchatPhotoView(APIView):
    """
    Acheter l'accès aux photos premium d'un bien.
    Body: { "bien_id": int, "type_achat": "ACHAT_UNIQUE", "mode_paiement": "CB" }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AchatPhotoCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        achat = serializer.save()
        return Response(AchatPhotoSerializer(achat).data, status=status.HTTP_201_CREATED)

    def get(self, request):
        achats = AchatPhoto.objects.filter(client=request.user)
        return Response(AchatPhotoSerializer(achats, many=True).data)


# ── Abonnements ───────────────────────────────────────────────────────────────

@extend_schema(tags=['transactions'])
class AbonnementView(generics.RetrieveUpdateAPIView):
    """Consulter ou modifier son abonnement premium."""
    serializer_class = AbonnementSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return Abonnement.objects.filter(client=self.request.user).first()


# ── Facture PDF ───────────────────────────────────────────────────────────────

@extend_schema(tags=['transactions'])
class FactureHTMLView(APIView):
    """Génère une facture PDF pour un paiement (paiement ou remboursement)."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            paiement = PaiementClient.objects.select_related(
                'client', 'bien', 'facture'
            ).get(pk=pk)
        except PaiementClient.DoesNotExist:
            return Response({'detail': 'Paiement introuvable.'}, status=404)

        user = request.user
        is_admin = user.is_staff or user.role == 'ADMIN'
        is_client = paiement.client == user
        is_proprio = paiement.bien and paiement.bien.proprietaire == user
        if not (is_admin or is_client or is_proprio):
            return Response({'detail': 'Permission refusee.'}, status=403)

        from django.http import HttpResponse
        import io
        from reportlab.lib.pagesizes import A4
        from reportlab.lib import colors
        from reportlab.lib.units import cm
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.lib.enums import TA_RIGHT, TA_LEFT, TA_CENTER

        est_remb = paiement.statut == 'REMBOURSEE'
        facture  = getattr(paiement, 'facture', None)
        numero   = facture.numero if facture else f"FAC-{paiement.reference}"
        date_pay = paiement.date_transaction.strftime('%d/%m/%Y a %H:%M')
        date_emi = facture.date_emission.strftime('%d/%m/%Y') if facture else paiement.date_transaction.strftime('%d/%m/%Y')
        montant    = float(paiement.montant)
        montant_ht = round(montant / 1.18, 2)
        tva_val    = round(montant - montant_ht, 2)
        TYPE_LBL = {
            'LOYER': 'Loyer', 'ACOMPTE_VENTE': 'Acompte sur vente',
            'SOLDE_VENTE': 'Solde vente', 'CAUTION': 'Caution',
            'FRAIS_AGENCE': "Frais d'agence",
        }
        type_lbl   = TYPE_LBL.get(paiement.type_paiement, paiement.type_paiement)
        bien_titre = paiement.bien.titre if paiement.bien else '-'
        client     = paiement.client
        client_nom = f"{client.first_name} {client.last_name}".strip() or client.username

        GOLD  = colors.HexColor('#B8860B')
        RED   = colors.HexColor('#C0392B')
        DARK  = colors.HexColor('#1A1714')
        LIGHT = colors.HexColor('#F5F3EE')
        GRAY  = colors.HexColor('#888888')
        WHITE = colors.white
        accent = RED if est_remb else GOLD
        titre_doc = 'FACTURE DE REMBOURSEMENT' if est_remb else 'FACTURE'

        def ps(name, **kw):
            defaults = dict(fontName='Helvetica', fontSize=9, leading=13, textColor=DARK)
            defaults.update(kw)
            return ParagraphStyle(name, **defaults)

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4,
            leftMargin=2*cm, rightMargin=2*cm, topMargin=1.5*cm, bottomMargin=1.5*cm)
        story = []

        # ── En-tête ───────────────────────────────────────────────────────────
        accent_hex = '#C0392B' if est_remb else '#B8860B'
        hdr = Table([[
            Paragraph(
                '<font size=22 color=#FFFFFF><b>GKAT</b></font>'
                f'<font size=22 color={accent_hex}><b> Immobilier</b></font><br/>'
                '<font size=8 color=#AAAAAA>Plateforme immobiliere premium</font>',
                ps('hdr_l', leading=26, textColor=WHITE)
            ),
            Paragraph(
                f'<font size=14 color={accent_hex}><b>{titre_doc}</b></font><br/>'
                f'<font size=9 color=#CCCCCC>N {numero}</font><br/>'
                f'<font size=9 color=#AAAAAA>Emise le {date_emi}</font>',
                ps('hdr_r', alignment=TA_RIGHT, leading=18, textColor=WHITE)
            ),
        ]], colWidths=[9*cm, 8*cm])
        hdr.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), DARK),
            ('PADDING',    (0,0), (-1,-1), 16),
            ('VALIGN',     (0,0), (-1,-1), 'MIDDLE'),
        ]))
        story.append(hdr)
        story.append(HRFlowable(width='100%', thickness=4, color=accent, spaceAfter=14))

        # ── Badge ─────────────────────────────────────────────────────────────
        badge_txt = 'REMBOURSEMENT' if est_remb else 'PAIEMENT VALIDE'
        badge = Table([[Paragraph(f'  {badge_txt}  ', ps('bdg', fontName='Helvetica-Bold', fontSize=9, textColor=WHITE))]],
                      colWidths=[5*cm], hAlign='LEFT')
        badge.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), accent),
            ('PADDING',    (0,0), (-1,-1), 5),
        ]))
        story.append(badge)
        story.append(Spacer(1, 14))

        # ── Parties ───────────────────────────────────────────────────────────
        parties = Table([[
            Paragraph(
                '<font size=7 color=#999999>EMETTEUR</font><br/>'
                '<font size=11><b>GKAT Immobilier</b></font><br/>'
                '<font size=9 color=#555555>contact@gkat-immobilier.com</font><br/>'
                '<font size=9 color=#555555>www.gkat-immobilier.com</font>',
                ps('em', leading=15)
            ),
            Paragraph(
                '<font size=7 color=#999999>CLIENT</font><br/>'
                f'<font size=11><b>{client_nom}</b></font><br/>'
                f'<font size=9 color=#555555>@{client.username}</font><br/>'
                f'<font size=9 color=#555555>{client.email or "-"}</font>',
                ps('cl', leading=15)
            ),
        ]], colWidths=[8.5*cm, 8.5*cm])
        parties.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), LIGHT),
            ('PADDING',    (0,0), (-1,-1), 12),
            ('LINEAFTER',  (0,0), (0,-1), 0.5, colors.HexColor('#DDDDDD')),
            ('VALIGN',     (0,0), (-1,-1), 'TOP'),
        ]))
        story.append(parties)
        story.append(Spacer(1, 16))

        # ── Dates ─────────────────────────────────────────────────────────────
        dates_rows = [
            ['Date du paiement', date_pay],
            ["Date d'emission", date_emi],
        ]
        if paiement.bien and hasattr(paiement.bien, 'date_publication') and paiement.bien.date_publication:
            dates_rows.append(['Bien publie le', paiement.bien.date_publication.strftime('%d/%m/%Y')])

        dates_tbl = Table(dates_rows, colWidths=[8*cm, 9*cm])
        dates_tbl.setStyle(TableStyle([
            ('FONTNAME',       (0,0), (-1,-1), 'Helvetica'),
            ('FONTSIZE',       (0,0), (-1,-1), 9),
            ('TEXTCOLOR',      (0,0), (0,-1), GRAY),
            ('FONTNAME',       (1,0), (1,-1), 'Helvetica-Bold'),
            ('TEXTCOLOR',      (1,0), (1,-1), DARK),
            ('ROWBACKGROUNDS', (0,0), (-1,-1), [LIGHT, WHITE]),
            ('PADDING',        (0,0), (-1,-1), 7),
            ('GRID',           (0,0), (-1,-1), 0.5, colors.HexColor('#DDDDDD')),
        ]))
        story.append(dates_tbl)
        story.append(Spacer(1, 16))

        # ── Prestations ───────────────────────────────────────────────────────
        desc = f'Remboursement - {type_lbl}' if est_remb else type_lbl
        presta = Table(
            [['Description', 'Bien', 'Reference', 'Montant'],
             [desc, bien_titre, paiement.reference, f'{montant:,.0f} FCFA']],
            colWidths=[5*cm, 5*cm, 4*cm, 3*cm]
        )
        presta.setStyle(TableStyle([
            ('BACKGROUND',  (0,0), (-1,0), DARK),
            ('TEXTCOLOR',   (0,0), (-1,0), WHITE),
            ('FONTNAME',    (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE',    (0,0), (-1,-1), 9),
            ('BACKGROUND',  (0,1), (-1,-1), LIGHT),
            ('TEXTCOLOR',   (0,1), (-1,-1), DARK),
            ('TEXTCOLOR',   (3,1), (3,-1), accent),
            ('FONTNAME',    (3,1), (3,-1), 'Helvetica-Bold'),
            ('ALIGN',       (3,0), (3,-1), 'RIGHT'),
            ('PADDING',     (0,0), (-1,-1), 9),
            ('GRID',        (0,0), (-1,-1), 0.5, colors.HexColor('#DDDDDD')),
        ]))
        story.append(presta)
        story.append(Spacer(1, 14))

        # ── Totaux ────────────────────────────────────────────────────────────
        totaux = Table(
            [['Montant HT', f'{montant_ht:,.2f} FCFA'],
             ['TVA (18%)',  f'{tva_val:,.2f} FCFA'],
             ['Total TTC',  f'{montant:,.0f} FCFA']],
            colWidths=[5*cm, 4*cm], hAlign='RIGHT'
        )
        totaux.setStyle(TableStyle([
            ('FONTNAME',  (0,0), (-1,1), 'Helvetica'),
            ('FONTNAME',  (0,2), (-1,2), 'Helvetica-Bold'),
            ('FONTSIZE',  (0,0), (-1,-1), 9),
            ('FONTSIZE',  (0,2), (-1,2), 11),
            ('TEXTCOLOR', (0,0), (0,-1), GRAY),
            ('TEXTCOLOR', (1,0), (1,1), DARK),
            ('TEXTCOLOR', (1,2), (1,2), accent),
            ('ALIGN',     (1,0), (1,-1), 'RIGHT'),
            ('LINEABOVE', (0,2), (-1,2), 1.5, DARK),
            ('PADDING',   (0,0), (-1,-1), 6),
        ]))
        story.append(totaux)
        story.append(Spacer(1, 16))

        # ── Note ──────────────────────────────────────────────────────────────
        note = (
            "Ce document confirme le remboursement suite a l'annulation de votre reservation. "
            "Le montant sera credite sous 3 a 5 jours ouvres."
            if est_remb else
            "Ce document confirme la reception de votre paiement. "
            "Conservez-le comme justificatif. Contact : contact@gkat-immobilier.com"
        )
        note_tbl = Table([[Paragraph(note, ps('note', fontSize=8, textColor=colors.HexColor('#555555'), leading=12))]],
                         colWidths=[17*cm])
        note_tbl.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), LIGHT),
            ('LINEAFTER',  (0,0), (0,-1), 3, accent),
            ('PADDING',    (0,0), (-1,-1), 10),
        ]))
        story.append(note_tbl)
        story.append(Spacer(1, 14))

        # ── Pied de page ──────────────────────────────────────────────────────
        story.append(HRFlowable(width='100%', thickness=0.5, color=colors.HexColor('#DDDDDD'), spaceBefore=6))
        footer = Table([[
            Paragraph(f'<font size=7 color=#999999>GKAT Immobilier - {paiement.date_transaction.year}</font>',
                      ps('fl', fontSize=7, textColor=GRAY)),
            Paragraph(f'<font size=7 color=#999999>Ref : </font>'
                      f'<font size=7 color={accent_hex}><b>{paiement.reference}</b></font>',
                      ps('fr', fontSize=7, alignment=TA_RIGHT, textColor=GRAY)),
        ]], colWidths=[9*cm, 8*cm])
        footer.setStyle(TableStyle([('PADDING', (0,0), (-1,-1), 4)]))
        story.append(footer)

        try:
            doc.build(story)
        except Exception as build_err:
            import traceback as tb
            err_detail = tb.format_exc()
            from django.http import HttpResponse as HR
            return HR(f'<pre>PDF BUILD ERROR:\n{err_detail}</pre>', content_type='text/html', status=500)

        buffer.seek(0)

        fname = f"facture-remboursement-{paiement.reference}.pdf" if est_remb else f"facture-{paiement.reference}.pdf"
        resp = HttpResponse(buffer, content_type='application/pdf')
        resp['Content-Disposition'] = f'attachment; filename="{fname}"'
        return resp
