# MiMeta: Planificador de ahorro

Aplicación local en español con interfaz adaptable a celulares, identidad visual MiMeta y logo propio. Permite personalizar planes de ahorro, presupuesto, participantes, calendario mensual y fondo de emergencias. Incluye un ejemplo basado en el plan de mudanza de referencia, modo oscuro y seguimiento de metas y aportes completados.

## Iniciar

1. Instala Node.js 18 o una versión más reciente.
2. Abre una terminal en esta carpeta y ejecuta `npm start`.
3. Abre `http://localhost:3000`.

No requiere dependencias adicionales. Los datos del plan se guardan en el almacenamiento local del navegador.

## Publicar e instalar en iPhone

El archivo `render.yaml` configura Render para ejecutar el servidor Node, servir la PWA y mantener disponible el endpoint de IA en el mismo sitio HTTPS.

1. Sube este proyecto a un repositorio GitHub.
2. En Render, crea un **Blueprint** y conecta ese repositorio; Render detectará `render.yaml` y publicará el servicio.
3. Abre el enlace HTTPS del servicio en Safari en el iPhone, toca **Compartir** y elige **Agregar a pantalla de inicio**.

El manifiesto y el service worker permiten instalar la PWA y abrir la interfaz cargada previamente sin conexión. Los datos del plan siguen guardados localmente en cada navegador. El plan gratuito de Render puede suspender el servicio tras un periodo sin uso y tardar al despertar.

## Seguimiento compartido

En **Invitar** se crea un enlace que contiene una copia del plan en el fragmento de la URL. La otra persona necesita poder acceder a la aplicación publicada para abrirlo. Al abrir el enlace, se guarda una copia separada en su navegador; los cambios no se sincronizan entre personas. Evita compartir el enlace con personas no autorizadas, ya que incluye los datos actuales del plan.

En **Plan mensual**, registra el monto aportado y marca las casillas **Aporte logrado** y **Meta lograda** para llevar el seguimiento de cada mes. El modo oscuro se conserva en ese navegador.

## Recordatorios

En **Resumen → Recordatorios** puedes activar avisos mensuales para registrar el aporte, revisar la meta y revisar el progreso. El valor inicial es el día 30 a las 9:00 a. m., hora de Santo Domingo; si el mes no llega a ese día, el aviso se calcula para su último día. El aviso aparece dentro de la app cuando está abierta y hay un registro de ahorro para ese mes. No es una notificación push y no llega con la app cerrada; la configuración y el control de avisos se guardan en el navegador de cada dispositivo.

## Generar con IA

La función usa la API de OpenAI. Escribe una clave API en el formulario de IA para cada solicitud; no se guarda en el navegador ni en los datos del plan. La clave se envía al servidor local y este contacta `api.openai.com`. El uso de la API puede tener costo según tu cuenta y modelo.

Puedes editar el resultado generado antes de usarlo. La IA puede cometer errores en sus cálculos; verifica presupuestos, fechas y aportes.

La generación con IA requiere el servidor Node activo. La clave API se ingresa para cada solicitud y no se guarda en el navegador; nunca la añadas al repositorio.

## Exportar

Usa **Guardar PDF** para abrir la impresión del navegador y guardar el resumen como PDF.
