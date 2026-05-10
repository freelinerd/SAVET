import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import 'document_view_screen.dart';

class HelpScreen extends StatelessWidget {
  const HelpScreen({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppBar(
          backgroundColor: AppColors.primaryNavy,
          title: const Text('Ayuda y Contacto', style: AppStyles.screenTitle),
          bottom: TabBar(
            labelColor: AppColors.accentGold,
            unselectedLabelColor: Colors.white70,
            indicatorColor: AppColors.accentGold,
            indicatorWeight: 3,
            labelStyle:
                const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            unselectedLabelStyle: const TextStyle(fontSize: 16),
            tabs: const [Tab(text: 'Contacto'), Tab(text: 'Preguntas (FAQ)')],
          ),
        ),
        body: const TabBarView(children: [_ContactTab(), _FaqTab()]),
      ),
    );
  }
}

// ── PESTAÑA CONTACTO ───────────────────────────────────────────────
class _ContactTab extends StatelessWidget {
  const _ContactTab();

  Future<void> _launch(String url) async {
    final uri = Uri.parse(url);
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      debugPrint('No se pudo abrir $url');
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 8),
        const Text('Estamos aquí para servirle',
            style: AppStyles.sectionTitle, textAlign: TextAlign.center),
        const SizedBox(height: 6),
        Text('Lunes a viernes · 8:00 a.m. – 4:00 p.m.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 15, color: AppColors.grey600)),
        const SizedBox(height: 28),

        _ContactCard(
          title: 'WhatsApp',
          subtitle: '(809) 682-8266',
          icon: Icons.chat,
          iconColor: const Color(0xFF25D366),
          bgColor: const Color(0xFFE8F5E9),
          onTap: () => _launch(
              'https://wa.me/18096828266?text=Hola,%20necesito%20asistencia%20de%20la%20Hermandad'),
        ),
        _ContactCard(
          title: 'Teléfono Principal',
          subtitle: '(809) 682-8266',
          icon: Icons.phone_in_talk,
          iconColor: AppColors.primaryNavy,
          bgColor: AppColors.navyLight,
          onTap: () => _launch('tel:+18096828266'),
        ),
        _ContactCard(
          title: 'Teléfono Secundario',
          subtitle: '(809) 688-6461',
          icon: Icons.phone_android,
          iconColor: AppColors.primaryNavy,
          bgColor: AppColors.navyLight,
          onTap: () => _launch('tel:+18096886461'),
        ),
        _ContactCard(
          title: 'Correo Electrónico',
          subtitle: 'info@veteranosrd.com',
          icon: Icons.email_outlined,
          iconColor: AppColors.warning,
          bgColor: AppColors.warningLight,
          onTap: () =>
              _launch('mailto:info@veteranosrd.com?subject=Consulta desde App'),
        ),
        _ContactCard(
          title: 'Nuestra Ubicación',
          subtitle: 'Av. John F. Kennedy 3, Esq. Leopoldo Navarro Sto. Dgo.',
          icon: Icons.location_on_outlined,
          iconColor: AppColors.accentRed,
          bgColor: AppColors.redLight,
          onTap: () => _launch('https://maps.app.goo.gl/VRzfuT1fSBcefJqdA'),
        ),
        const SizedBox(height: 10),

        // Contenedor centrado para los enlaces tipo hipervínculo
        Column(
          children: [
            GestureDetector(
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => const DocumentViewScreen(
                    title: 'Términos de Uso',
                    content: '''INFORMACIÓN RELEVANTE

Es requisito necesario para la adquisición de los productos que se ofrecen en este sitio, que lea y acepte los siguientes Términos y Condiciones que a continuación se redactan. El uso de nuestros servicios así como la compra de nuestros productos implicará que usted ha leído y aceptado los Términos y Condiciones de Uso en el presente documento. Todas los productos  que son ofrecidos por nuestro sitio web pudieran ser creadas, cobradas, enviadas o presentadas por una página web tercera y en tal caso estarían sujetas a sus propios Términos y Condiciones. En algunos casos, para adquirir un producto, será necesario el registro por parte del usuario, con ingreso de datos personales fidedignos y definición de una contraseña.

El usuario puede elegir y cambiar la clave para su acceso de administración de la cuenta en cualquier momento, en caso de que se haya registrado y que sea necesario para la compra de alguno de nuestros productos. www.marina.mil.do no asume la responsabilidad en caso de que entregue dicha clave a terceros.

Todas las compras y transacciones que se lleven a cabo por medio de este sitio web, están sujetas a un proceso de confirmación y verificación, el cual podría incluir la verificación del stock y disponibilidad de producto, validación de la forma de pago, validación de la factura (en caso de existir) y el cumplimiento de las condiciones requeridas por el medio de pago seleccionado. En algunos casos puede que se requiera una verificación por medio de correo electrónico.

Los precios de los productos ofrecidos en esta Tienda Online es válido solamente en las compras realizadas en este sitio web.

LICENCIA

ARMADA DE LA REPÚBLICA DOMINICANA  a través de su sitio web concede una licencia para que los usuarios utilicen  los productos que son vendidos en este sitio web de acuerdo a los Términos y Condiciones que se describen en este documento.

USO NO AUTORIZADO

En caso de que aplique (para venta de software, templetes, u otro producto de diseño y programación) usted no puede colocar uno de nuestros productos, modificado o sin modificar, en un CD, sitio web o ningún otro medio y ofrecerlos para la redistribución o la reventa de ningún tipo.

PROPIEDAD

Usted no puede declarar propiedad intelectual o exclusiva a ninguno de nuestros productos, modificado o sin modificar. Todos los productos son propiedad  de los proveedores del contenido. En caso de que no se especifique lo contrario, nuestros productos se proporcionan  sin ningún tipo de garantía, expresa o implícita. En ningún esta compañía será  responsables de ningún daño incluyendo, pero no limitado a, daños directos, indirectos, especiales, fortuitos o consecuentes u otras pérdidas resultantes del uso o de la imposibilidad de utilizar nuestros productos.

POLÍTICA DE REEMBOLSO Y GARANTÍA

En el caso de productos que sean  mercancías irrevocables no-tangibles, no realizamos reembolsos después de que se envíe el producto, usted tiene la responsabilidad de entender antes de comprarlo.  Le pedimos que lea cuidadosamente antes de comprarlo. Hacemos solamente excepciones con esta regla cuando la descripción no se ajusta al producto. Hay algunos productos que pudieran tener garantía y posibilidad de reembolso pero este será especificado al comprar el producto. En tales casos la garantía solo cubrirá fallas de fábrica y sólo se hará efectiva cuando el producto se haya usado correctamente. La garantía no cubre averías o daños ocasionados por uso indebido. Los términos de la garantía están asociados a fallas de fabricación y funcionamiento en condiciones normales de los productos y sólo se harán efectivos estos términos si el equipo ha sido usado correctamente. Esto incluye:

– De acuerdo a las especificaciones técnicas indicadas para cada producto.
– En condiciones ambientales acorde con las especificaciones indicadas por el fabricante.
– En uso específico para la función con que fue diseñado de fábrica.
– En condiciones de operación eléctricas acorde con las especificaciones y tolerancias indicadas.

COMPROBACIÓN ANTIFRAUDE

La compra del cliente puede ser aplazada para la comprobación antifraude. También puede ser suspendida por más tiempo para una investigación más rigurosa, para evitar transacciones fraudulentas.

PRIVACIDAD

Este sitio web www.marina.mil.do garantiza que la información personal que usted envía cuenta con la seguridad necesaria. Los datos ingresados por usuario o en el caso de requerir una validación de los pedidos no serán entregados a terceros, salvo que deba ser revelada en cumplimiento a una orden judicial o requerimientos legales.

La suscripción a boletines de correos electrónicos publicitarios es voluntaria y podría ser seleccionada al momento de crear su cuenta.

ARMADA DE LA REPÚBLICA DOMINICANA reserva los derechos de cambiar o de modificar estos términos sin previo aviso.''',
                  ),
                ),
              ),
              child: const Text(
                'Términos de Uso',
                style: TextStyle(
                  fontSize: 15,
                  color: AppColors.primaryNavy,
                  decoration:
                      TextDecoration.underline, // Subrayado de hipervínculo
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
            const SizedBox(
                height:
                    5), // Espacio entre enlaces para evitar errores al tocar
            GestureDetector(
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => const DocumentViewScreen(
                    title: 'Política de Privacidad',
                    content: '''El presente Política de Privacidad establece los términos en que ARMADA DE LA REPÚBLICA DOMINICANA usa y protege la información que es proporcionada por sus usuarios al momento de utilizar su sitio web. Esta compañía está comprometida con la seguridad de los datos de sus usuarios. Cuando le pedimos llenar los campos de información personal con la cual usted pueda ser identificado, lo hacemos asegurando que sólo se empleará de acuerdo con los términos de este documento. Sin embargo esta Política de Privacidad puede cambiar con el tiempo o ser actualizada por lo que le recomendamos y enfatizamos revisar continuamente esta página para asegurarse que está de acuerdo con dichos cambios.

Información que es recogida

Nuestro sitio web podrá recoger información personal por ejemplo: Nombre,  información de contacto como  su dirección de correo electrónica e información demográfica. Así mismo cuando sea necesario podrá ser requerida información específica para procesar algún pedido o realizar una entrega o facturación.

Uso de la información recogida

Nuestro sitio web emplea la información con el fin de proporcionar el mejor servicio posible, particularmente para mantener un registro de usuarios, de pedidos en caso que aplique, y mejorar nuestros productos y servicios.  Es posible que sean enviados correos electrónicos periódicamente a través de nuestro sitio con ofertas especiales, nuevos productos y otra información publicitaria que consideremos relevante para usted o que pueda brindarle algún beneficio, estos correos electrónicos serán enviados a la dirección que usted proporcione y podrán ser cancelados en cualquier momento.

ARMADA DE LA REPÚBLICA DOMINICANA está altamente comprometido para cumplir con el compromiso de mantener su información segura. Usamos los sistemas más avanzados y los actualizamos constantemente para asegurarnos que no exista ningún acceso no autorizado.

Cookies

Una cookie se refiere a un fichero que es enviado con la finalidad de solicitar permiso para almacenarse en su ordenador, al aceptar dicho fichero se crea y la cookie sirve entonces para tener información respecto al tráfico web, y también facilita las futuras visitas a una web recurrente. Otra función que tienen las cookies es que con ellas las web pueden reconocerte individualmente y por tanto brindarte el mejor servicio personalizado de su web.

Nuestro sitio web emplea las cookies para poder identificar las páginas que son visitadas y su frecuencia. Esta información es empleada únicamente para análisis estadístico y después la información se elimina de forma permanente. Usted puede eliminar las cookies en cualquier momento desde su ordenador. Sin embargo las cookies ayudan a proporcionar un mejor servicio de los sitios web, estás no dan acceso a información de su ordenador ni de usted, a menos de que usted así lo quiera y la proporcione directamente, visitas a una web . Usted puede aceptar o negar el uso de cookies, sin embargo la mayoría de navegadores aceptan cookies automáticamente pues sirve para tener un mejor servicio web. También usted puede cambiar la configuración de su ordenador para declinar las cookies. Si se declinan es posible que no pueda utilizar algunos de nuestros servicios.

Enlaces a Terceros

Este sitio web pudiera contener en laces a otros sitios que pudieran ser de su interés. Una vez que usted de clic en estos enlaces y abandone nuestra página, ya no tenemos control sobre al sitio al que es redirigido y por lo tanto no somos responsables de los términos o privacidad ni de la protección de sus datos en esos otros sitios terceros. Dichos sitios están sujetos a sus propias políticas de privacidad por lo cual es recomendable que los consulte para confirmar que usted está de acuerdo con estas.

Control de su información personal

En cualquier momento usted puede restringir la recopilación o el uso de la información personal que es proporcionada a nuestro sitio web.  Cada vez que se le solicite rellenar un formulario, como el de alta de usuario, puede marcar o desmarcar la opción de recibir información por correo electrónico.  En caso de que haya marcado la opción de recibir nuestro boletín o publicidad usted puede cancelarla en cualquier momento.

Esta compañía no venderá, cederá ni distribuirá la información personal que es recopilada sin su consentimiento, salvo que sea requerido por un juez con un orden judicial.

ARMADA DE LA REPÚBLICA DOMINICANA Se reserva el derecho de cambiar los términos de la presente Política de Privacidad en cualquier momento.''',
                  ),
                ),
              ),
              child: const Text(
                'Política de Privacidad',
                style: TextStyle(
                  fontSize: 15,
                  color: AppColors.primaryNavy,
                  decoration:
                      TextDecoration.underline, // Subrayado de hipervínculo
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _ContactCard extends StatelessWidget {
  final String title, subtitle;
  final IconData icon;
  final Color iconColor, bgColor;
  final VoidCallback onTap;

  const _ContactCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.iconColor,
    required this.bgColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(bottom: 16),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration:
                    BoxDecoration(color: bgColor, shape: BoxShape.circle),
                child: Icon(icon, size: 32, color: iconColor),
              ),
              const SizedBox(width: 18),
              Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                    Text(title,
                        style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.bold,
                            color: AppColors.textDark)),
                    const SizedBox(height: 3),
                    Text(subtitle,
                        style: TextStyle(
                            fontSize: 16,
                            color: iconColor,
                            fontWeight: FontWeight.w600)),
                  ])),
              Icon(Icons.arrow_forward_ios, color: AppColors.grey200, size: 16),
            ]),
          ),
        ),
      );
}

// ── PESTAÑA FAQ ────────────────────────────────────────────────────
class _FaqTab extends StatelessWidget {
  const _FaqTab();

  @override
  Widget build(BuildContext context) {
    final faqs = [
      {
        'q': '¿Cuándo se realiza el pago de la pensión?',
        'a':
            'Los pagos se realizan entre los días 18 y 25 de cada mes. Si cae fin de semana o feriado, se hace el siguiente día laborable.',
      },
      {
        'q': '¿Cómo solicito un seguro médico (SENASA)?',
        'a':
            'Vaya a "Solicitar Servicio" en la app, elija "Seg. SENASA" y llene el formulario. También puede visitar nuestras oficinas con su cédula.',
      },
      {
        'q': '¿Qué hago si perdí mi carnet de pensionado?',
        'a':
            'Repórtelo inmediatamente a nuestras oficinas al (809) 682-8266 y solicite un duplicado presentando su cédula de identidad.',
      },
      {
        'q': '¿Puedo solicitar un préstamo a través de la Hermandad?',
        'a':
            'Sí. Necesita su cédula, carnet de pensionado y llenar el formulario en la oficina. Vea los detalles en Servicios → Préstamo.',
      },
      {
        'q': '¿Cómo actualizo mis datos bancarios?',
        'a':
            'Cree una solicitud de tipo "Administrativo" desde la app y describa el cambio, o visítenos con su libreta bancaria y cédula.',
      },
      {
        'q': '¿Cómo sé cuándo está lista mi solicitud?',
        'a':
            'En "Mis Solicitudes" puede ver el estado en tiempo real. Recibirá también una notificación cuando cambie. Próximamente por SMS.',
      },
    ];

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: faqs.length,
      itemBuilder: (context, i) => Card(
        margin: const EdgeInsets.only(bottom: 12),
        child: Theme(
          data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
          child: ExpansionTile(
            iconColor: AppColors.accentGold,
            collapsedIconColor: AppColors.grey400,
            title: Text(faqs[i]['q']!,
                style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: AppColors.primaryNavy)),
            childrenPadding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
            children: [
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.navyLight,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(faqs[i]['a']!,
                    style: const TextStyle(
                        fontSize: 17, color: AppColors.textDark, height: 1.4)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
