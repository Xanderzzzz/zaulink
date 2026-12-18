# ZauLink para Android

App que muestra https://www.zaulink.com. Los enlaces de WhatsApp los entrega a Android con una orden normal, así que en celulares con WhatsApp clonado aparece «Abrir con».

## Cómo se compila
Cada cambio en la carpeta `android/` hace que GitHub compile el APK solo (pestaña **Actions** del repositorio) y lo deja en:
**https://www.zaulink.com/descargas/ZauLink.apk**

## Firma definitiva (antes de repartir la app a muchos docentes)
Mientras no existan estos secretos, el APK sale con una **firma de prueba**: sirve para instalar y probar, pero cada versión nueva puede pedir desinstalar la anterior.

Para la firma definitiva, en GitHub → **Settings → Secrets and variables → Actions → New repository secret**, crea:
- `ANDROID_KEYSTORE_B64`: el archivo de llave (.jks) convertido a base64
- `KEYSTORE_PASSWORD`: la contraseña de la llave
- `KEY_ALIAS`: el alias de la llave
- `KEY_PASSWORD`: la contraseña del alias (si es la misma, puedes omitirla)

Guarda una copia de la llave y sus contraseñas en un lugar seguro: si se pierden, las actualizaciones tendrían que instalarse desinstalando la app.
