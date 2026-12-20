# ZauLink

Seguimiento académico y comunicación con representantes. Cada docente entra con su usuario, registra sus cursos, su nómina y sus asignaturas, y envía comunicados por correo y WhatsApp con un solo toque.

**Partes del sistema**
- `index.html`, `app.js`, `styles.css`: la aplicación que ve el docente.
- `api/`: el servidor. Envía los correos con Resend y administra docentes y licencias. Este código **no** lo ven los docentes.
- `supabase/schema.sql`: la base de datos, con seguridad por fila (cada docente ve solo lo suyo).

---

## Puesta en marcha (una sola vez)

### 1. Supabase: base de datos
1. En tu proyecto de Supabase, abre **SQL Editor → New query**, pega todo el contenido de `supabase/schema.sql` y presiona **Run**. Repite lo mismo con `supabase/permisos.sql`, luego con `supabase/02_calificaciones.sql` luego con `supabase/03_formato_informe.sql` luego con `supabase/04_modulos.sql` luego con `supabase/05_planes.sql` luego con `supabase/06_solo_plan.sql` luego con `supabase/07_plantilla_word.sql`, luego con `supabase/08_convocatorias.sql` luego con `supabase/09_firma.sql` luego con `supabase/10_correo_propio.sql` y por último con `supabase/11_formatos_institucion.sql`.
2. En **Authentication → Sign In / Providers**, desactiva **Allow new users to sign up**. Así solo tú creas las cuentas de los docentes.
3. En **Authentication → URL Configuration**, pon:
   - **Site URL:** `https://zaulink.com`
   - **Redirect URLs:** `https://zaulink.com`
4. Crea tu usuario en **Authentication → Users → Add user → Create new user**, con tu correo y una contraseña, y marca *Auto Confirm User*.
5. Vuelve al **SQL Editor**, cambia el correo por el tuyo y ejecuta:
   ```sql
   update public.perfiles set rol = 'admin', licencia_hasta = null
   where email = 'TU_CORREO@gmail.com';
   ```
6. En **Project Settings → API** copia tres datos, que usarás en Vercel: **Project URL**, **anon / publishable key** y **service_role / secret key**. La service_role es secreta: no la compartas con nadie.

### 2. Resend: correos
1. Ve a **Domains → Add Domain → zaulink.com**. Como tu dominio está en Cloudflare, usa el botón de configuración automática con Cloudflare si aparece. Si no, copia cada registro DNS en Cloudflare → **zaulink.com → DNS → Add record**.
2. Espera a que el dominio diga **Verified**.
3. Ve a **API Keys → Create API Key**, con permiso *Sending access*, y cópiala. Es secreta.

### 3. Vercel: publicar
1. Ve a **Add New → Project**, importa el repositorio **zaulink** de GitHub. En *Framework Preset* deja **Other**.
2. Antes de presionar Deploy, abre **Environment Variables** y agrega:

   | Nombre | Valor |
   |---|---|
   | `SUPABASE_URL` | Project URL de Supabase |
   | `SUPABASE_ANON_KEY` | anon / publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key (secreta) |
   | `RESEND_API_KEY` | API key de Resend (secreta) |
   | `CORREO_REMITENTE` | `avisos@zaulink.com` |
   | `CORREO_SOPORTE` (opcional) | `soporte@zaulink.com` — el contacto que ven los docentes |
   | `TELEFONO_SOPORTE` (opcional) | WhatsApp de soporte, p. ej. `593991234567`. Si no se pone, se usa el teléfono de «Mi perfil» de la cuenta de soporte |
   | `GOOGLE_CLIENT_ID` (opcional) | ID de cliente OAuth de Google, para que los docentes envíen desde su Gmail |
   | `GOOGLE_CLIENT_SECRET` (opcional) | Secreto del cliente OAuth de Google (secreto) |
   | `LIMITE_GMAIL` (opcional) | `150` (correos al día por docente desde su Gmail) |
   | `LIMITE_DIARIO` | `80` (correos máximos por docente al día) |

3. Presiona **Deploy**.
4. En **Settings → Domains**, agrega `zaulink.com` y `www.zaulink.com`. Como el dominio está en Cloudflare, sigue las indicaciones de Vercel para crear los registros en Cloudflare. Deja la nube de Cloudflare en **gris (DNS only)** para esos registros.

### 4. Probar
1. Entra a `https://zaulink.com` con tu usuario.
2. En **Mi perfil**, completa tu nombre, firma, institución y lugar.
3. En **Cursos y estudiantes**, crea un curso, agrega una asignatura y pon un estudiante de prueba **con tu propio correo y teléfono**.
4. En **Comunicados**, envía un comunicado de prueba y confirma que llega.
5. En **Docentes**, crea la cuenta de tu primer cliente.

---

## Uso diario del administrador
- **Crear un docente:** pestaña **Docentes → Nuevo docente**. Entrégale su correo y la contraseña temporal.
- **Renovar una licencia:** cambia la fecha en «Licencia hasta». Se guarda sola.
- **Suspender a un docente:** desmarca «Activo». Podrá ver sus datos, pero no enviar ni modificar.
- **Olvidó su contraseña:** presiona «Nueva contraseña» y entrégale la nueva. El docente también puede usar «Olvidé mi contraseña» en la pantalla de inicio.

## Límites del plan gratuito
- **Resend:** 100 correos al día y 3.000 al mes en total. Cuando tengas más clientes, sube al plan Pro.
- **Supabase gratuito:** pausa el proyecto tras 1 semana sin uso. Con clientes reales, pasa al plan Pro.

## Calificaciones
En la pestaña **Calificaciones** cada docente crea las actividades de cada trimestre (formativas o sumativas) y escribe las notas. La nota del trimestre pondera formativa y sumativa (70/30 por defecto, editable en Mi perfil). Los estudiantes bajo la nota mínima aparecen en «Estudiantes en riesgo», y si el aviso automático está activado se envía un correo al representante una vez por asignatura y trimestre. Desde cada estudiante se abre su **Informe académico** para imprimir, guardar en PDF o enviar.

## Preparado para crecer
La base de datos ya incluye las tablas `periodos` y `calificaciones`. Sirven para agregar más adelante el registro de notas, la detección de bajo rendimiento y los informes automáticos.
