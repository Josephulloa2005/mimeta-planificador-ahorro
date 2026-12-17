# MiMeta: Planificador de ahorro

Aplicación en español con interfaz adaptable a celulares, identidad visual MiMeta y logo propio. Permite personalizar planes de ahorro, presupuesto, participantes, calendario mensual y fondo de emergencias. Incluye un ejemplo basado en el plan de mudanza de referencia, modo oscuro y seguimiento de metas y aportes completados.

## Iniciar

1. Instala Node.js 18 o una versión más reciente.
2. Abre una terminal en esta carpeta y ejecuta `npm start`.
3. Abre `http://localhost:3000`.

No requiere dependencias adicionales. Los planes se guardan localmente, salvo cuando creas un enlace compartido; en ese caso el plan se guarda en Supabase para sincronizar las ediciones.

## Publicar e instalar en iPhone

El archivo `render.yaml` configura Render para ejecutar el servidor Node, servir la PWA y mantener disponible el endpoint de IA en el mismo sitio HTTPS.

1. Sube este proyecto a un repositorio GitHub.
2. En Render, crea un **Blueprint** y conecta ese repositorio; Render detectará `render.yaml` y publicará el servicio.
3. Abre el enlace HTTPS del servicio en Safari en el iPhone, toca **Compartir** y elige **Agregar a pantalla de inicio**.

El manifiesto y el service worker permiten instalar la PWA y abrir la interfaz cargada previamente sin conexión. Los planes no compartidos siguen guardados localmente en cada navegador. El plan gratuito de Render puede suspender el servicio tras un periodo sin uso y tardar al despertar.

## Seguimiento compartido

En **Invitar** se crea un enlace privado para que las personas invitadas editen el mismo plan desde distintos dispositivos. Los cambios se guardan en Supabase y se actualizan en los dispositivos conectados cada pocos segundos. Cualquier persona que tenga el enlace puede ver y editar el plan; compártelo solo con personas de confianza. Puedes desactivar el enlace desde ese mismo diálogo. La colaboración necesita conexión a internet.

### Configurar la sincronización

1. Crea un proyecto en Supabase y ejecuta [`supabase.sql`](./supabase.sql) en su SQL Editor.
2. Copia la URL del proyecto y su clave `service_role`.
3. En Render, abre **Environment** para el servicio y configura `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`. La clave `service_role` debe permanecer solo en el servidor; no la añadas a archivos públicos ni al navegador.
4. Despliega de nuevo el servicio. Sin estas variables, los planes locales siguen funcionando, pero no se pueden crear enlaces compartidos.

Para desarrollo local, copia [`.env.example`](./.env.example) a `.env` y define las mismas variables. No subas `.env` a Git.

En **Plan mensual**, registra el monto aportado y marca las casillas **Aporte logrado** y **Meta lograda** para llevar el seguimiento de cada mes. El modo oscuro se conserva en ese navegador.

## Recordatorios

En **Resumen → Recordatorios** puedes activar avisos mensuales para registrar el aporte, revisar la meta y revisar el progreso. El valor inicial es el día 30 a las 9:00 a. m., hora de Santo Domingo; si el mes no llega a ese día, el aviso se calcula para su último día. El aviso aparece dentro de la app cuando está abierta y hay un registro de ahorro para ese mes. No es una notificación push y no llega con la app cerrada; la configuración y el control de avisos se guardan en el navegador de cada dispositivo.

## Generar con IA

La función usa la API de OpenAI. Escribe una clave API en el formulario de IA para cada solicitud; no se guarda en el navegador ni en los datos del plan. La clave se envía al servidor local y este contacta `api.openai.com`. El uso de la API puede tener costo según tu cuenta y modelo.

Puedes editar el resultado generado antes de usarlo. La IA puede cometer errores en sus cálculos; verifica presupuestos, fechas y aportes.

La generación con IA requiere el servidor Node activo. La clave API se ingresa para cada solicitud y no se guarda en el navegador; nunca la añadas al repositorio.

## Exportar

Usa **Guardar PDF** para abrir la impresión del navegador y guardar el resumen como PDF.
