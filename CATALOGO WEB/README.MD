# 📦 Catálogo Web con Hotspot

Sistema de catálogo web interactivo que permite crear, administrar y compartir productos mediante hotspots sobre imágenes PDF. Los clientes pueden ver productos, agregar al carrito y enviar pedidos directamente por WhatsApp.

## ✨ Características

- **Gestión de Catálogo**: Sube un PDF y conviértelo automáticamente en un catálogo interactivo
- **Hotspots Interactivos**: Marca productos directamente sobre las páginas del catálogo
- **Productos Variables**: Soporte para productos con variantes (colores, tallas, modelos)
- **Productos Simples**: Productos sin variaciones
- **Sistema de Cupones**: Códigos de descuento personalizables
- **Popups Promocionales**: Ventanas emergentes configurables por página
- **Carrito de Compras**: Sistema completo con cálculo de precios y delivery
- **Pedidos por WhatsApp**: Envío automático de pedidos formateados a tu número

## 🚀 Instalación

### Requisitos Previos

- Python 3.7+
- pip (gestor de paquetes de Python)
- Navegador web moderno

### Dependencias de Python

```bash
pip install flask flask-cors pillow PyMuPDF werkzeug
```

## 📁 Estructura del Proyecto

```
catalogo-web/
├── app.py                      # Servidor Flask principal
├── templates/
│   ├── index.html             # Interfaz de administración
│   └── catalog_template.html  # Template del catálogo
├── static/
│   ├── assets/               # Recursos adicionales
│   ├── catalogs/             # Catálogos generados
│   ├── images/               # Páginas del PDF convertidas
│   ├── popup/                # Imágenes de popups
│   ├── products/             # Imágenes de productos
│   ├── catalog_script.js     # JavaScript del catálogo
│   ├── catalog_styles.css    # Estilos del catálogo
│   ├── script.js             # JavaScript del admin
│   ├── style.css             # Estilos del admin
│   ├── cupon_delivery.json   # Config de cupones y delivery
│   ├── hotspots.json         # Datos de hotspots
│   └── popup.json            # Config de popups
└── uploads/                  # PDFs subidos
```

## 📋 Uso

### 1. Iniciar el Servidor de Administración

```bash
python app.py
```

El servidor se iniciará en `http://localhost:5000`

### 2. Crear tu Catálogo

1. **Subir PDF**: Sube tu catálogo en formato PDF
2. **Agregar Hotspots**: Haz clic sobre los productos en cada página para crear hotspots
3. **Configurar Productos**:
   - **Simples**: Un solo precio, opcionalmente con atributos (color, talla, modelo)
   - **Variables**: Múltiples combinaciones de color + otro atributo
4. **Subir Imágenes**: Agrega fotos de cada producto/variante
5. **Configurar Extras**:
   - Códigos de descuento
   - Costo de delivery
   - Popups promocionales
6. **Generar Catálogo**: Descarga el catálogo HTML completo

### 3. Desplegar el Catálogo

Para compartir tu catálogo públicamente:

1. **Descarga** el catálogo generado desde la interfaz
2. **Prepara los archivos** para subir:
   ```
   ├── catalog.html (renombrar desde el HTML descargado)
   └── static/
       ├── catalog_script.js
       ├── catalog_styles.css
       └── products/ (con todas las imágenes de productos)
   ```
3. **Configura WhatsApp**: Edita `catalog.html` y busca la línea:
   ```javascript
   window.open(`https://wa.me/51987654321?text=${encodeURIComponent(message)}`);
   ```
   Reemplaza `51987654321` con tu número (código país + número sin espacios)

4. **Sube a tu hosting**:
   - **Netlify**: Arrastra la carpeta al dashboard
   - **Cloudflare Pages**: Conecta con Git o sube manualmente
   - **Vercel**: Deploy directo desde tu repositorio

### 4. Compartir con Clientes

- Comparte el link de tu catálogo
- Los clientes navegan, seleccionan productos y envían pedidos
- Recibes los pedidos directamente en WhatsApp con formato profesional

## 🎨 Tipos de Productos

### Producto Simple
- Precio único
- Atributos opcionales (1 tipo): color, talla o modelo
- Una imagen principal + imágenes por atributo

### Producto Variable
- Precio por combinación de atributos
- Siempre: Color + (Talla o Modelo)
- Una imagen por color + variaciones de precio

## 🎯 Funcionalidades Adicionales

### Códigos de Descuento
Crea cupones con:
- Código personalizado
- Porcentaje o monto fijo
- Aplicación automática en el checkout

### Popups Promocionales
- Configura popups por página
- Sube imagen promocional (800x800px)
- Define tiempo de aparición y URL de destino

### Cálculo de Delivery
- Configura costo de envío
- Se suma automáticamente al total
- Visible en el resumen del pedido

## 🛠️ Tecnologías

- **Backend**: Python (Flask)
- **Conversión PDF**: PyMuPDF / pdftoppm
- **Procesamiento de Imágenes**: Pillow
- **Frontend**: HTML5, CSS3, JavaScript Vanilla
- **Almacenamiento**: JSON (archivo local)

## ⚙️ Configuración Avanzada

### Cambiar Calidad de Imágenes

En `app.py`, línea ~200:
```python
mat = fitz.Matrix(2.0, 2.0)  # 2x zoom = 200 DPI
```

### Personalizar Estilos

Edita `static/catalog_styles.css` para cambiar:
- Colores del tema
- Tamaños de botones
- Estilos del carrito

## 🐛 Solución de Problemas

**Error al convertir PDF:**
```bash
pip install PyMuPDF
# O instala pdftoppm: apt-get install poppler-utils
```

**Imágenes no se cargan:**
- Verifica que las rutas en `catalog.html` sean relativas
- Asegúrate de subir la carpeta `static/products` completa

**Pedidos no llegan a WhatsApp:**
- Verifica el número (formato: código país + número)
- Ejemplo correcto: `51987654321` (Perú)

## 📱 Hosting Recomendado

| Plataforma | Características |
|------------|----------------|
| **Netlify** | Deploy automático, SSL gratis |
| **Cloudflare Pages** | CDN global, muy rápido |
| **Vercel** | Integración con Git |
| **GitHub Pages** | Hosting gratuito estático |

## 🤝 Contribuciones

Las contribuciones son bienvenidas:

1. Fork el proyecto
2. Crea una rama (`git checkout -b feature/NuevaCaracteristica`)
3. Commit tus cambios (`git commit -m 'Agrega X característica'`)
4. Push a la rama (`git push origin feature/NuevaCaracteristica`)
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT.

## 📧 Soporte

Para preguntas o reportar issues, abre un issue en el repositorio.

---

**¿Te gustó el proyecto?** ⭐ Dale una estrella en GitHub