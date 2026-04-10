@echo off
echo ============================================
echo  GKAT Immobilier - Mise a jour base MySQL
echo ============================================
echo.
echo Etape 1 : Application des migrations...
python manage.py migrate biens
python manage.py migrate users  
python manage.py migrate visites
echo.
echo Etape 2 : Relancer le serveur
echo   python manage.py runserver
echo.
echo ============================================
pause
