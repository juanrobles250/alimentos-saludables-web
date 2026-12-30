# Guía del panel · Alimentos Saludables

Esta guía explica, paso a paso, cómo manejar la tienda desde el panel.
Se puede usar desde el celular o desde la compu.

---

## Cómo entrar

1. Abrí la dirección de la tienda y agregale **/admin** al final.
   Ejemplo: `alimentos-saludables.vercel.app/admin`
2. Escribí tu **correo** y tu **contraseña**. Con el botón **Mostrar** podés ver lo que escribiste.
3. Tocá **Entrar**.

> Consejo: guardá la página del panel en favoritos o como acceso directo en la pantalla del celular.

En la parte de arriba siempre hay un botón **Inicio** (o **Volver**) para regresar, y uno de **Tienda** para ver cómo la ven los clientes.

---

## Lo de todos los días

### Franjas de entrega
- Las entregas se agrupan en **franjas** del tamaño de **Configuración → Envío y retiro → Cada** (por ejemplo 15 o 30 minutos): 12:00, 12:15, 12:30…
- Cada franja admite hasta **3 pedidos** (se cambia en **Configuración → Franjas de entrega**).
- El cliente elige **hoy o el próximo día** y la hora de la lista. Si esa franja está completa, le sale un aviso: puede enviarlo igual y espera la confirmación por WhatsApp.
- Al **confirmar** un pedido, entra en la franja que eligió o, si está completa, en la siguiente con lugar. **Lo antes posible** = llegada + 40 minutos (configurable), con la misma regla.

### Pedidos de hoy (el tablero del Inicio)
Arriba hay una fila con **5 fechas**: dos días antes, el día elegido en el medio y dos después. Las flechas **‹ ›** mueven un día para atrás o para adelante. Un **puntito naranja** marca los días con algo pendiente (pedidos sin entregar o entregados sin cobrar). Al tocar una fecha, todo el tablero (Nuevos, Cocina, Camino, Listos) y **Vendido** muestran **solo los pedidos de ese día**: nada de ayer ni de mañana. Se abre solo en el primer estado que tenga pedidos. Si un día anterior quedó con algo pendiente, lo marca el puntito naranja: tocá esa fecha para verlo. **Volver a hoy** vuelve al día de hoy.

Cada pedido pasa por 4 estados. Arriba hay 4 botones con la cantidad: **Nuevos · Cocina · Camino · Listos**. Tocá uno para ver esos pedidos. Al abrir, el tablero muestra el primer estado que tenga pedidos.
- **Nuevos**: los que llegaron por la web, en el día que eligió el cliente (si no eligió, el día en que llegaron). Botón **Confirmar → cocina** Al tocar la tarjeta se ve todo lo que pidió: cada plato con su guarnición, extras, aclaraciones y precio, el horario, cómo paga, a qué hora llegó y el mensaje que dejó el cliente.
- **Cocina**: lo que hay que preparar hoy, con el nombre y qué pidió (tocá la tarjeta para ver guarnición y aclaraciones). Botón **Listo, sale 🛵**. Se puede ver de dos maneras, con los botones de arriba de la lista:
  - **Orden de cocina** (la que viene puesta): una sola fila numerada **1, 2, 3…** con la **hora de entrega en grande**. Arriba va lo que se prepara primero. El panel la ordena solo según la hora en que hay que empezar cada pedido (la hora de entrega menos lo que tarda el plato: 30 minutos si no se cargó otro tiempo). Cualquiera —también el secretario— cambia el orden con las flechas **↑ ↓** de cada tarjeta, por ejemplo para preparar junto lo que conviene hacer junto. La hora de entrega funciona como **semáforo** (solo en el día de hoy): **verde** si todavía hay tiempo (debajo dice *Empezar 12:00*), **amarillo** cuando ya llegó la hora de empezarlo y hasta 15 minutos después (*Empezar ya*), y **rojo** si pasaron más de 15 minutos (*Atrasado 20 min*). Los de «Lo antes posible» y los que no tienen horario quedan en color neutro, sin semáforo. Un pedido nuevo se acomoda solo en su lugar según la hora, sin desarmar lo que ya ordenaste. *(Para que las flechas funcionen hay que correr una vez `14-orden-de-cocina.sql` en Supabase; mientras tanto la fila se ordena sola.)*
  - **Por horario**: como antes, agrupado por franja de entrega (12:00, 12:15…) y con cuántos pedidos hay en cada una. Los dueños pueden arrastrar un pedido a otra franja. Los pedidos de otro día se ven tocando esa fecha arriba. El botón **Qué cocinar hoy** suma las porciones y guarniciones de todos los pedidos del día.
- **Camino**: dirección y cuánto cobrar, en una fila numerada **1, 2, 3…** con la hora de entrega en grande: arriba va el que se entrega primero. Cada pedido que sale de cocina queda último, y cualquiera cambia el orden del reparto con las flechas **↑ ↓** de cada tarjeta. Botón **✓ Entregado**: si debe plata, pregunta **¿Pagó?** → **Sí en efectivo / Sí por transferencia / Sí por Mercado Pago / Pagó una parte / A cuenta / No, queda debiendo**. Si pagó, la venta entra sola a la caja. **Pagó una parte**: escribís cuánto dejó y dónde entró; esa plata entra a la caja y el resto queda debiendo. **A cuenta**: no paga ahora y lo que falta se suma a su cuenta corriente (el cartel pasa a «A cuenta» y se cobra después desde Clientes).
- **Listos**: lo entregado hoy. Si alguno quedó debiendo, tiene el botón **Cobrar**.
- Cada tarjeta muestra siempre cómo está la plata: **Pagado** (verde), **Debe / Sin pagar** (rojo), **Seña · falta** (amarillo) o **A cuenta** (azul).
- Al tocar **Listo, sale 🛵**, abajo aparece **Avisar**: abre WhatsApp con "Tu pedido ya salió" para el cliente.
- En **Camino**, **Abrir recorrido en Google Maps** arma el viaje con todas las direcciones, en el mismo orden que dejaste con las flechas.
- En **Qué cocinar hoy** se puede **mandar la lista por WhatsApp** o **imprimirla**.
- **Agregar más cosas a un pedido** (en cualquier estado, también si ya se entregó): tocá la tarjeta y después **＋ Agregar o cambiar platos**. Sumá o sacá platos y tocá **Guardar**: el total se actualiza solo (si tenía envío o descuento, se mantiene). Si ya había pagado, avisa cuánto queda debiendo y la tarjeta muestra **Pagó $… · falta $…**; la diferencia se cobra con **Cobrar**. En los pedidos web de **Nuevos**, el botón es **Confirmar y agregar o cambiar platos**: lo pasa a cocina y lo abre para cambiarlo.
- Lo demás (editar hora o datos, cobrar antes, WhatsApp, volver atrás, cancelar) está en **⋯**.
- Si tocás algo sin querer, abajo aparece **Deshacer** unos segundos.
- **＋ Anotar → Pedido** (el botón verde redondo del medio de la barra de abajo en el celular y la tablet; *Anotar* o *Cargar pedido* en la computadora) abre la ventana para cargar uno a mano, en 3 pasos (quién pide · qué pidió · cuándo y cómo paga; ver *Cargar un pedido*). El día ya viene puesto en el que estás mirando arriba (normalmente **Hoy**); se cambia con **Hoy · Mañana · Otro día**. El horario se elige tocando **Lo antes posible** o una franja (12:00, 12:15…; si dice 3/3 está completa). Los platos **★ destacados** y los más pedidos aparecen primero; **Ver todos los platos** muestra el resto. El precio y la aclaración de cada plato se cambian con **✎**. **Pedido especial** (algo que no está en el menú): escribí lo que pidió en el buscador y tocá **Agregar "…" como pedido especial** (o el botón **Pedido especial**), y poné el precio. Al final se elige **¿Cómo paga?**: Ya pagó · Paga al recibir · Dejó seña · Cuenta corriente · Queda debiendo (ya se lo llevó y paga otro día).
- Los pedidos **entregados sin cobrar de días anteriores** se ven en esa fecha (con el puntito naranja) y en **Historial de pedidos → Entregados sin pagar**.
- Los dueños ven arriba una franja con **Vendido** (lo cobrado ese día) y **Te deben** (lo que falta cobrar de los pedidos de ese día), siempre del día elegido arriba; al tocarla abre el **Historial de pedidos** de ese día con lo que falta cobrar. Lo que deben en total está en **Clientes**. Los dueños también pueden arrastrar pedidos de franja desde **⠿**.

### Caja de hoy
En el menú **≡** → **Caja de hoy**:
- Al empezar el día: **Abrir caja**. Ya viene puesto lo que quedó al cerrar el día anterior: si está bien, solo tocá *Abrir caja*. Si te equivocaste en el monto, tocá **Corregir** al lado de "Abriste con…".
- Arriba se ve el **efectivo en caja** y lo que entró hoy por transferencia o Mercado Pago.
- Lo que se cobra en los pedidos aparece solo. Para lo demás: **Entró plata** o **Anotar gasto** (ponés el monto, tocás para qué —por ejemplo Verdulería— y de qué caja salió; ya viene puesto Efectivo). Los botones de guardar quedan siempre a la vista. Si tenés varios tickets, **Guardar y anotar otro** guarda y deja la hoja lista para el siguiente, y te va diciendo cuántos llevás y por cuánto. El gasto también se anota desde cualquier pantalla con **＋ Anotar → Gasto**.
- Cada movimiento tiene un tachito para borrarlo si se cargó mal. Si un cobro quedó de un pedido que se canceló o se borró, aparece en rojo "El pedido se canceló o se borró" y no suma en **Vendido**.
- **Mandar resumen del día por WhatsApp** arma el mensaje con lo vendido, gastos, efectivo y lo que te deben; elegís a quién mandarlo.
- Al terminar: **Cerrar caja**, contás el efectivo y te dice si coincide.

### Historial de pedidos
En los filtros **Por cobrar** y **Entregados sin pagar** aparece **Recordar a todos por WhatsApp**: va abriendo el mensaje de cada deudor, uno por uno (tocás *Enviar*, lo mandás y seguís con el próximo).

En el menú **≡** → **Historial de pedidos** están **todos** los pedidos (de la web y cargados a mano), de cualquier día y en cualquier estado, agrupados por día.
- Cada renglón dice en qué va (Nuevo, Cocina, En camino, Entregado, Cancelado) y cómo está la plata (Pagado, Debe, Seña · falta, A cuenta).
- Filtros: **Todos · Por cobrar · Entregados sin pagar · Cancelados**. Arriba dice el total, por ejemplo "Te deben $85.000 en 6 pedidos".
- Días: **Hoy · Semana · Mes · Todo · Elegir fechas**, y el buscador por nombre o teléfono.
- Tocá un pedido para ver el detalle y los botones **Agregar o cambiar platos**, **Cobrar**, **WhatsApp**…
- Los de **cuenta corriente** no aparecen en "Entregados sin pagar" (se pagan a fin de mes), pero sí en "Por cobrar".

### Listas (Clientes, Historial)
Todas funcionan igual: cada elemento es **un renglón** con lo justo (nombre, un dato y un cartel a la derecha: cuánto debe, si está pagado, el estado). **Tocalo para abrirlo**: abajo aparecen el detalle y los botones (cobrar, WhatsApp, editar…). Tocalo de nuevo para cerrarlo. Arriba hay un buscador y filtros (por ejemplo **Deben** o una etiqueta).

### Instalar el panel en el celular
En el menú **≡** (o al final del Inicio) tocá **Instalar en el celular**. Queda un ícono **Panel** en la pantalla del teléfono que abre directo acá, a pantalla completa. En iPhone: Safari → Compartir → *Agregar a pantalla de inicio*.

### La barra de abajo y el menú ≡
En el celular hay una barra fija abajo con lo de todos los días: **Hoy · Caja · ＋ Anotar · Clientes · Historial** (un toque y estás).

**＋ Anotar** es el botón verde redondo del medio y reemplaza a la libretita: está en todas las pantallas y pregunta **¿Qué querés anotar?**
- **Pedido**: abre la ventana para cargar un pedido (si estás mirando otro día en el tablero, viene puesto ese día).
- **Gasto**: cuánto, para qué y guardar (ver *Caja de hoy*). Si la caja ya está cerrada, avisa antes.
- **Pago de un cliente**: muestra los que deben (el que más debe, arriba; si son muchos aparece un buscador). Tocás quién pagó y se abre **Registrar pago**, igual que en Clientes.

En la computadora el mismo botón **Anotar** está arriba del menú de la izquierda.

En el celular, las tres líneas de arriba a la izquierda abren todo el panel. Primero lo de todos los días (**Pedidos de hoy, Caja de hoy, Clientes, Historial de pedidos**) y después el resto (Finanzas, Menús, Configuración…). En la computadora está siempre a la izquierda.

### Pedidos nuevos
Cuando entra un pedido por la web, en cualquier pantalla del panel **suena un ding-dong**, vibra el celular, la pestaña dice "(1) Panel" y aparece una franja verde **🔔 Pedido nuevo de …**: tocala para ir a confirmarlo. (El sonido funciona después de haber tocado algo en el panel; es una regla de los navegadores.)

Cuando alguien pide por la web, aparece en **Pedidos de hoy → Nuevos** (el número se actualiza solo). Ahí se confirma con **Confirmar → cocina**.

### Abrir o cerrar los pedidos
La web **toma pedidos a toda hora**. Arriba de todo en el Inicio hay una barrita:
- **Punto verde · Pedidos abiertos**: dice si hoy hay entregas o cuál es el próximo día de entregas.
- **Punto rojo · Pedidos cerrados**: los clientes ven el menú pero no pueden enviar. Se usa con **Cerrar** / **Abrir** (por ejemplo, si se terminó la comida).

Lo que se configura (en **Configuración**) es **cuándo se entrega**: los **días que hay entregas** y los **horarios de envío y de retiro**. Si alguien pide de noche o un día sin entregas, elige horario del próximo día de entregas.

### Elegir los destacados del día
1. Tocá **Elegir destacados de hoy**.
2. Hay tres lugares. El **1° lugar** es el más grande y lleva el sello "Plato del día".
3. En cada lugar tocá **Elegir plato** (o **Cambiar**) y tocá el plato que quieras.
4. Tocá **Guardar destacados**.

### Los precios son un subtotal
En la tienda y en el mensaje de WhatsApp el precio aparece como **Subtotal**, con el aviso de que el precio final se confirma por WhatsApp. Así podés sumar el envío, un pedido especial o cualquier ajuste al responderle al cliente. El texto del aviso se cambia en **Configuración → Textos**.

### Pedido especial
Debajo de los 3 destacados hay una tarjeta verde, **Pedido especial**, donde el cliente escribe lo que quiere (algo que no está en el menú, porciones distintas, un menú para una dieta). Te llega en el mismo mensaje con la frase "precio a confirmar", y vos le respondés el precio por WhatsApp.
En **Configuración → Pedido especial** podés esconder la tarjeta o cambiarle el título y la explicación.

### Armar la imagen del menú para redes
En **Inicio → Menú para redes** la web arma sola la imagen para Instagram, Facebook o los estados de WhatsApp, con las fotos y los nombres de tus platos.
1. **¿Qué querés mostrar?** Elegí *Top 3*, *5 platos*, *10 platos* o *3 con foto + lista* (tres con foto y hasta 10 más solo con el nombre).
2. **Elegí los platos** tocándolos en la lista. El primero es el más grande. Con las flechas cambiás el orden y con la cruz sacás uno. El botón **Usar los destacados de hoy** los carga solos.
3. **Diseño y colores**: *Flyer festivo*, *Bandeja* o *Revista*, en verde, ciruela o verde oscuro. Elegí **Historia** (para estados e historias) o **Publicación** (para el feed).
4. **Textos**: el título (Menú del día, de la semana, Recomendados, Para congelar), el sello del primer plato (o sin sello), y si mostrar precios y fecha. La fecha se elige con **Hoy · Mañana · Otro día** (con *Otro día* aparece el calendario para poner cualquier fecha). Sirve para armar hoy la imagen de mañana o de otro día.
5. Mirá la **vista previa** y tocá **Descargar imagen**. En el celular también aparece **Compartir**, que la manda directo a WhatsApp o Instagram.

La web recuerda lo último que elegiste, así que al día siguiente solo cambiás los platos.

### Ver los pedidos que llegaron
En **Historial de pedidos** quedan todos los pedidos enviados desde la web (marcados con 🌐 Web). Tocá un pedido para ver el detalle.
El pedido real siempre llega por **WhatsApp**: esta lista es para tener un registro.

---

## Los platos

### Cargar un plato nuevo
1. En **Inicio**, tocá **Cargar un plato nuevo**.
2. Completá los pasos:
   1. **Foto**: tocá **Elegir foto** y sacá o elegí una foto. La web la achica sola.
   2. **Nombre y descripción**.
   3. **Precio**: elegí **Un solo precio** o **Tiene opciones con su precio** (por ejemplo: Clásicas, Gratinadas, Napolitanas, cada una con su precio).
   4. **Guarnición, extras y tiempo**: tildá si viene con guarnición a elección. Los extras son cosas que el cliente puede sumar, como "Con masa integral". Si no cuestan nada, dejá el precio en 0. En **¿Cuánto tarda en prepararse?** tocá 15, 30, 45, 60 o 90 minutos (o escribí otro); si no tocás nada cuenta como **30 minutos**. Ese tiempo es solo para ordenar la cocina: el cliente no lo ve en la tienda. *(Para poder cambiarlo hay que correr una vez `14-orden-de-cocina.sql` en Supabase.)*
   5. **Ingredientes**: escribí uno y tocá **Agregar**. Para borrar uno, tocá la cruz.
   6. **Etiquetas**: tocá las que correspondan (Sin TACC, Veggie, Nuevo…).
   7. **Dónde aparece**: la categoría y el estado.
3. Tocá **Guardar**. Si falta algo, aparece un aviso en rojo justo donde hay que completar.

### Cambiar un plato (precio, foto, nombre…)
**Menús** → tocá el plato o el botón **Editar** → cambiá lo que necesites → **Guardar**.

### Pausar, dar de baja o borrar
En **Menús** hay tres listas:

| Lista | Qué significa | Cuándo usarla |
|---|---|---|
| **A la venta** | El plato se ve en la tienda | Siempre que se vende |
| **Pausados** | Escondido por ahora, no se borra | "Hoy no hay", "se terminó" |
| **Dados de baja** | Ya no se vende, queda guardado | Platos que salieron de la carta |

- **Pausar** lo esconde. Para que vuelva, andá a **Pausados** y tocá **Mostrar**.
- **Dar de baja** lo saca de la carta. Desde **Dados de baja** se puede **Volver a vender** o **Borrar** para siempre.
- Antes de borrar, la web siempre pregunta. Borrar no se puede deshacer.

### Cambiar el orden de los platos
En **Menús → A la venta**, usá las flechas ▲ ▼ de cada plato para subirlo o bajarlo dentro de su categoría.

---

## Mensaje de WhatsApp con el menú del día
En **Menú para redes → Mensaje de WhatsApp**:
1. Elegí la **plantilla**: *General (con precios)* o *Ingenio (sin precios)*. Con **Nueva** armás otra.
2. Elegí la **fecha del mensaje** con **Hoy · Mañana · Otro día** (es la misma que elegiste para la imagen). Después elegí los **platos del día** tocando el **+** (o **Usar los destacados** / **Usar los de la imagen**). Con las flechas cambiás el orden. Se guardan solos.
3. El **mensaje listo** se arma solo: encabezado con la fecha, los platos del día (con o sin precio, y "Con Guarnición a elección." si llevan) y el cuerpo fijo. Tocá **Copiar mensaje** y pegalo en el grupo, o **Abrir WhatsApp**.
4. Para cambiar el encabezado o el cuerpo fijo (wraps, ensaladas, guarniciones…), tocá **Editar** en el paso 4, escribí y **Guardar plantilla**.

## Finanzas

En **Inicio → Finanzas**. Arriba hay pestañas; la persona que solo carga ve únicamente **Hoy**.

### Hoy (lo de todos los días)
1. **A la mañana:** en *Apertura de caja* contá el efectivo, escribí cuánto hay y tocá **Abrir caja**.
2. **Durante el día:** tocá el botón grande que corresponda: **+ Venta**, **+ Gasto**, **+ Pago a persona**, **+ Compra a proveedor**. Escribí el monto, elegí de qué caja salió o a cuál entró (Efectivo, Banco, Mercado Pago) y tocá **Guardar**.
   - Las **ventas** pueden ser *rápidas* (solo el monto) o *con los platos* (así cuentan en "más vendidos").
   - En las **compras**, si quedó para pagar después, tocá *Queda para pagar después*: se suma a lo que le debés a ese proveedor.
3. Abajo se ve todo lo cargado hoy. Con el lápiz se corrige y con el tachito se borra.

### Pedidos de la web
En **Pedidos de hoy → Nuevos**, al tocar **Confirmar → cocina** el pedido pasa a la cocina (pendiente de pago). Todavía no cuenta en Finanzas. Se cobra con **Cobrar** (en el tablero o en el Historial) y recién ahí entra como venta. El filtro **Por cobrar** del Historial muestra lo que falta cobrar.

### Solo para el dueño
- **Venta olvidada de otro día:** al **Cobrar** (o al cargar un pedido como *Ya pagó* o *Dejó seña*) aparece **¿Cuándo entró la plata?**: **Hoy** (lo normal), **El día del pedido** u **Otra fecha**. Así suma en el Vendido de ese día. Si la caja de ese día ya estaba cerrada, avisa. El secretario no ve esta opción: siempre cobra con fecha de hoy.
- **Movimientos:** todo lo cargado por mes, con filtro y **Descargar en Excel**.
- **Caja:** cuánto hay en cada caja, **Pase entre cajas**, **Retiro del dueño**, **Aporte** y el **Cierre de caja**: contás el efectivo y la web te dice si coincide, falta o sobra. Si un saldo no coincide con la realidad, **Corregir saldo**.
- **Proveedores:** lo que le debés a cada uno, sus compras por mes, **Compra** y **Pagar deuda**.
- **Personal:** las personas y sus pagos.
- **Gastos fijos:** alquiler, luz, gas… Se cargan una vez con su día de vencimiento y cada mes aparecen como *Pendiente* o *Vencido* hasta que tocás **Pagar**.
- **Resúmenes:** ingresos, egresos y ganancia (hoy, semana, mes), en qué se va la plata, platos más vendidos y la comparación con el mes anterior.
  - Los colores de las tarjetas: **verde** lo que entró, **rojo** lo que salió y **verde oscuro** la ganancia (si da pérdida, rojo). En los indicadores, la raya **verde** es que va bien, **naranja** que conviene revisar y **roja** que hay un problema.
- **Ajustes:** las cajas y su **comisión %** (se descuenta sola en cada venta), las categorías de gastos y las copias en Excel.

## Pedidos para otro día y Clientes

Los pedidos para otro día (por ejemplo, el domingo cargás los del lunes) se cargan igual que todos, eligiendo la fecha. Aparecen en **Pedidos de hoy** al tocar esa fecha arriba, y en el **Historial**.

1. Tocá **＋ Anotar → Pedido** (o **Cargar pedido** en la computadora, o **Nuevo pedido** en el Historial). El pedido se carga en **3 pasos cortos**; arriba dice en cuál estás y abajo siempre hay **Atrás** y **Seguir**:
   - **Paso 1 · ¿Quién pide?** Aparecen **los que más piden**, con lo que debe cada uno a la vista: tocá el cliente y pasa solo al paso 2. Si no está en la lista, escribí el nombre para buscarlo. Si es nuevo, escribí el nombre (y el teléfono si lo tenés) y tocá **Seguir**: se agenda solo al guardar.
   - **Paso 2 · ¿Qué pidió?** Si el cliente ya pidió antes aparece **Lo de siempre** con su último pedido: **Repetir este pedido** lo copia entero. Si no, tocá **+** en los platos. La **guarnición** se elige tocando un botón (primero están las que más salen; **Otra…** muestra todas). **Seguir** muestra el total.
   - **Paso 3 · ¿Cuándo y cómo paga?** Día, horario, envío o retira, dirección, total y cómo paga: **Ya pagó**, **Paga al recibir**, **Dejó seña**, **Cuenta corriente** o **Queda debiendo**. Terminás con **Guardar pedido**.
   
   Si entrás desde un cliente (**Nuevo pedido** en Clientes) o copiando un pedido, arranca directo en el paso 2. Al **editar** un pedido ya cargado se ve todo junto en una sola pantalla, para ir directo a lo que hay que cambiar.
2. Lo que se cobra entra como venta en Finanzas **el día que se cobra**, no el día de la entrega.
3. Cuando se entrega, tocá **Entregado**. Puede quedar entregado y todavía sin pagar; después se cobra con **Cobrar**.
4. **Qué cocinar hoy** (en Cocina) suma los platos del día.

Al cargar un encargo, escribí el nombre y tocá el cliente de la lista: se completan su teléfono y dirección. Si los cambiás ahí, valen solo para ese encargo; la ficha del cliente no se toca. Si no estaba agendado, se agenda solo al guardar. Los platos se suman con el botón **+** (tocalo varias veces para más porciones).

**Dos direcciones**: en Clientes, **Editar datos** → **Otra dirección** (por ejemplo, la del trabajo). Al cargar un pedido para ese cliente aparecen las dos como botones 📍 debajo de Dirección: tocá la que corresponde. Se completa sola la primera.

**Etiquetas**: en Clientes, **Editar datos** → Etiquetas (Tribunales, Ingenio, Hospital…). Sirven para filtrar la lista, y en Clientes se ve cuánto debe cada etiqueta.

**Clientes** muestra quién debe cuánto (los que más deben, arriba). **Registrar pago** descuenta de los encargos más viejos primero (también se llega con **＋ Anotar → Pago de un cliente**). **Recordar pago** abre WhatsApp con el mensaje listo.

## Listas

**Etiquetas** y **Guarniciones** ahora están dentro de **Menús**: arriba hay tres pestañas, **Platos · Etiquetas · Guarniciones**.

- **Etiquetas**: crear etiquetas nuevas, cambiarles el nombre, el color y el dibujo (hay 16 dibujos: hoja, sin TACC, sin lactosa, sin azúcar, pescado, pollo, proteico, fruta, picante y más), o borrarlas. Si tildás "Mostrar como filtro", los clientes pueden filtrar por ella.
- **Guarniciones**: la lista que elige el cliente. Si hoy no hay alguna, tocá **Pausar**. Si una guarnición cuesta más (por ejemplo $800), escribilo en **Extra** y tocá **Guardar**: se suma sola al precio del plato y el cliente la ve como "(+ $800)". Si viene incluida, dejá el extra en 0.
- **Categorías** (está aparte, en el menú **≡ → Categorías**): los grupos del catálogo (Wraps, Ensaladas…). Con las flechas cambiás el orden en que aparecen.

---

## Configuración

Cambiá lo que necesites y tocá **Guardar configuración** abajo de todo.

- **WhatsApp de pedidos**: el número que recibe los pedidos. Con **Probar el número** se abre WhatsApp para verificar que esté bien.
- **Días y horario**: qué días se toman pedidos, desde qué hora y a qué hora cierra la cocina.
- **Envío y retiro**: si hacés envíos y/o se puede retirar, y entre qué horas. El cliente elige un horario de esa franja.
- **Formas de pago**: agregá o quitá (Efectivo, Transferencia, Mercado Pago…). El "dato para el cliente" (por ejemplo el alias) aparece en el mensaje.
- **Textos**: el saludo con el que empieza el mensaje de WhatsApp y el cartel que ve el cliente cuando está cerrado.

---

## Si algo no anda

| Pasa esto | Hacé esto |
|---|---|
| "No hay conexión a internet" | Revisá el wifi o los datos y volvé a intentar. |
| "Se cerró la sesión" | Tocá **Salir** y volvé a entrar. |
| La foto no sube | Probá con otra foto o sacala de nuevo con la cámara. |
| Cambié algo y no se ve en la tienda | Recargá la tienda (deslizá hacia abajo en el celular). |
| Me olvidé la contraseña | Pedile a quien armó la web que la cambie desde Supabase. |
