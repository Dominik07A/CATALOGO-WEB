from flask import Flask, render_template, request, send_from_directory, jsonify
import os
import subprocess
import json
import uuid
from werkzeug.utils import secure_filename
from PIL import Image
import fnmatch
from flask import jsonify, request

app = Flask(__name__)

# Configuración de carpetas
UPLOAD_FOLDER = 'uploads'
IMAGES_FOLDER = os.path.join('static', 'images')
PRODUCTS_FOLDER = os.path.join('static', 'products')
POPUP_FOLDER = os.path.join('static', 'popup')
CATALOGS_FOLDER = os.path.join('static', 'catalogs')

# Archivos de configuración
HOTSPOTS_FILE = os.path.join('static', 'hotspots.json')
cupon_delivery_FILE = os.path.join('static', 'cupon_delivery.json')

ALLOWED_EXTENSIONS = {'pdf'}
ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}

# Crear todas las carpetas necesarias
folders = [UPLOAD_FOLDER, IMAGES_FOLDER, PRODUCTS_FOLDER, POPUP_FOLDER, CATALOGS_FOLDER]
for folder in folders:
    os.makedirs(folder, exist_ok=True)

def allowed_file(filename, allowed_ext=ALLOWED_EXTENSIONS):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_ext

def check_existing_files():
    """Verifica si ya existen archivos PDF e imágenes"""
    pdf_exists = any(f.endswith('.pdf') for f in os.listdir(UPLOAD_FOLDER)) if os.path.exists(UPLOAD_FOLDER) else False
    images_exist = len([f for f in os.listdir(IMAGES_FOLDER) if f.endswith('.jpg')]) > 0 if os.path.exists(IMAGES_FOLDER) else False  # Cambio de .png a .jpg
    return pdf_exists and images_exist

def load_cupon_delivery():
    """Cargar configuración del catálogo (descuentos, delivery, etc.)"""
    if os.path.exists(cupon_delivery_FILE):
        with open(cupon_delivery_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {
        'discount_codes': [],
        'delivery_cost': 10.0,
        'popups': {}
    }

def save_cupon_delivery(config):
    """Guardar configuración del catálogo"""
    with open(cupon_delivery_FILE, 'w', encoding='utf-8') as f:
        json.dump(config, f, ensure_ascii=False, indent=2)

def generateProductHTML(product):
    """Genera el HTML para mostrar un producto en el modal del catálogo - VERSIÓN CORREGIDA"""
    productId = product.get('product_id', f"product_{product.get('id', '')}")
    
    # CORRECCIÓN: Verificar si es producto variable
    if product.get('type') == 'variable' and product.get('variants'):
        # Para productos variables, usar el primer color disponible
        first_color = list(product['variants'].keys())[0]
        variant_data = product['variants'][first_color]
        
        base_name = productId.replace("product_", "")
        clean_color = first_color.lower().replace(' ', '_').replace('/', '_')
        main_image_path = f"/static/products/{productId}/{base_name}-variable-{clean_color}.jpg"
        
        # Generar HTML de atributos variables
        attributes_html = generateVariableAttributesHTML(product)
        
    else:
        # Lógica actual para productos simples - SIN CAMBIOS
        main_image_path = f"/static/products/{productId}/{productId.split('-')[0]}-main.jpg"
        
        fallback_path = None
        if product.get('attributes'):
            if product['attributes'].get('colors') and len(product['attributes']['colors']) > 0:
                first_color = product['attributes']['colors'][0]
                clean_color = first_color.lower().replace(' ', '_').replace('/', '_')
                fallback_path = f"/static/products/{productId}/{productId.split('-')[0]}-color-{clean_color}.jpg"
            elif product['attributes'].get('tallas') and len(product['attributes']['tallas']) > 0:
                first_talla = product['attributes']['tallas'][0]
                clean_talla = first_talla.lower().replace(' ', '_').replace('/', '_')
                fallback_path = f"/static/products/{productId}/{productId.split('-')[0]}-talla-{clean_talla}.jpg"
            elif product['attributes'].get('modelos') and len(product['attributes']['modelos']) > 0:
                first_modelo = product['attributes']['modelos'][0]
                clean_modelo = first_modelo.lower().replace(' ', '_').replace('/', '_')
                fallback_path = f"/static/products/{productId}/{productId.split('-')[0]}-modelo-{clean_modelo}.jpg"
        
        attributes_html = generateAttributesHTML(product)
    
    # HTML de imagen con fallbacks - SIN CAMBIOS
    imageHTML = f'''
    <img src="{main_image_path}" class="product-image" 
         onerror="this.onerror=null; this.src='{fallback_path or '/static/images/no-image.png'}'; 
                  if(!this.src.includes('no-image')) {{ this.onerror=function(){{this.style.display='none'; this.nextElementSibling.style.display='flex';}}; }}" 
         alt="{product.get('name', 'Producto')}">
    <div style="width: 100%; height: 200px; background: #f8f9fa; display: none; align-items: center; justify-content: center; border-radius: 8px; margin-bottom: 15px;">
        <span style="color: #666;">Imagen no disponible</span>
    </div>
    '''
    
    price = product.get('price', 0)
    formatted_price = f"{price:.2f}" if isinstance(price, (int, float)) else "0.00"
    
    return f"""
        <div class="product-info">
            {imageHTML}
            <h3>{product.get('name', 'Producto sin nombre')}</h3>
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 15px;">
            <div class="product-price" id="productPrice">S/ {formatted_price}</div>
            <div class="quantity-controls" style="display: flex; align-items: center; gap: 8px; background: #f8f9fa; border: 2px solid #ff4444; border-radius: 25px; padding: 4px;">
                <button onclick="changeQuantity(-1)" style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #ff4444, #e53935); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 16px; box-shadow: 0 2px 4px rgba(255,68,68,0.3); transition: all 0.2s ease;">−</button>
                <span id="productQuantity" style="font-weight: bold; min-width: 30px; text-align: center; color: #333; font-size: 16px;">1</span>
                <button onclick="changeQuantity(1)" style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #ff4444, #e53935); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 16px; box-shadow: 0 2px 4px rgba(255,68,68,0.3); transition: all 0.2s ease;">+</button>
            </div>
        </div>
            <div class="product-description">{product.get('item', 'Sin descripción')}</div>
            
            {attributes_html}
            
            <button class="add-to-cart-btn" onclick="addToCart()">
                Agregar al Carrito
            </button>
        </div>
    """


def generateVariableAttributesHTML(product):
    """Genera HTML para productos variables (color + segundo atributo) - VERSIÓN MEJORADA"""
    if not product.get('variants'):
        return ''
    
    attributesHTML = ''
    colors = list(product['variants'].keys())
    
    if colors:
        # Mostrar colores
        attributesHTML += f"""
            <div style="margin-bottom: 15px;">
                <label style="font-weight: 600; margin-bottom: 8px; display: block;">Colores:</label>
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                    {' '.join([f'<button type="button" style="padding: 6px 12px; border: 2px solid #ddd; border-radius: 20px; background: white; cursor: pointer;" onclick="selectVariableColor(\'{color}\')" data-color="{color}">{color}</button>' for color in colors])}
                </div>
            </div>
        """
        
        # Obtener tipo de segundo atributo del primer color
        first_variant = product['variants'][colors[0]]
        if 'attributeType' in first_variant and 'attributes' in first_variant:
            attr_type = first_variant['attributeType']
            attr_label = 'Tallas' if attr_type == 'talla' else 'Modelos'
            
            attributesHTML += f"""
                <div style="margin-bottom: 15px;" id="secondaryAttributeDiv">
                    <label style="font-weight: 600; margin-bottom: 8px; display: block;">{attr_label}:</label>
                    <div style="display: flex; flex-wrap: wrap; gap: 8px;" id="secondaryAttributeOptions">
                        {' '.join([f'<button type="button" style="padding: 6px 12px; border: 2px solid #ddd; border-radius: 20px; background: white; cursor: pointer;" onclick="selectAttribute(\'{attr_type}\', \'{attr}\')">{attr}</button>' for attr in first_variant['attributes']])}
                    </div>
                </div>
            """
    
    return attributesHTML


def generateAttributesHTML(product):
    """Genera HTML para los atributos del producto"""
    attributesHTML = ''
    
    if product.get('attributes'):
        # Colores
        if product['attributes'].get('colors') and len(product['attributes']['colors']) > 0:
            attributesHTML += f"""
                <div style="margin-bottom: 15px;">
                    <label style="font-weight: 600; margin-bottom: 8px; display: block;">Colores:</label>
                    <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                        {' '.join([f'<button type="button" style="padding: 6px 12px; border: 2px solid #ddd; border-radius: 20px; background: white; cursor: pointer;" onclick="selectAttribute(\'color\', \'{color}\')">{color}</button>' for color in product['attributes']['colors']])}
                    </div>
                </div>
            """
        
        # Tallas
        if product['attributes'].get('tallas') and len(product['attributes']['tallas']) > 0:
            attributesHTML += f"""
                <div style="margin-bottom: 15px;">
                    <label style="font-weight: 600; margin-bottom: 8px; display: block;">Tallas:</label>
                    <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                        {' '.join([f'<button type="button" style="padding: 6px 12px; border: 2px solid #ddd; border-radius: 20px; background: white; cursor: pointer;" onclick="selectAttribute(\'talla\', \'{talla}\')">{talla}</button>' for talla in product['attributes']['tallas']])}
                    </div>
                </div>
            """
        
        # Modelos
        if product['attributes'].get('modelos') and len(product['attributes']['modelos']) > 0:
            attributesHTML += f"""
                <div style="margin-bottom: 15px;">
                    <label style="font-weight: 600; margin-bottom: 8px; display: block;">Modelos:</label>
                    <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                        {' '.join([f'<button type="button" style="padding: 6px 12px; border: 2px solid #ddd; border-radius: 20px; background: white; cursor: pointer;" onclick="selectAttribute(\'modelo\', \'{modelo}\')">{modelo}</button>' for modelo in product['attributes']['modelos']])}
                    </div>
                </div>
            """
    
    return attributesHTML

# RUTAS PARA MANEJAR ERRORES 404 COMUNES
@app.route('/favicon.ico')
def favicon():
    """Manejar solicitud de favicon para evitar error 404"""
    return '', 204  # No Content

@app.route('/.well-known/appspecific/com.chrome.devtools.json')
def chrome_devtools():
    """Manejar solicitud de Chrome DevTools para evitar error 404"""
    return '', 404

@app.route('/')
def index():
    files_exist = check_existing_files()
    images = []
    if files_exist:
        # Ordenar numéricamente
        files = [f for f in os.listdir(IMAGES_FOLDER) if f.endswith('.jpg')]
        
        def get_page_number(filename):
            try:
                return int(filename.split('_')[1].split('.')[0])
            except:
                return 0
        
        files.sort(key=get_page_number)
        images = [f"/static/images/{f}" for f in files]
    
    cupon_delivery = load_cupon_delivery()
    
    return render_template('index.html', 
                         files_exist=files_exist, 
                         existing_images=images,
                         cupon_delivery=cupon_delivery)

@app.route('/api/get_images')
def get_images():
    """API endpoint para obtener lista de imágenes existentes"""
    try:
        if os.path.exists(IMAGES_FOLDER):
            # Obtener archivos y ordenarlos numéricamente
            files = [f for f in os.listdir(IMAGES_FOLDER) if f.endswith('.jpg')]
            
            # Ordenar numéricamente por el número de página
            def get_page_number(filename):
                try:
                    # Extraer número de page_X.jpg
                    return int(filename.split('_')[1].split('.')[0])
                except:
                    return 0
            
            files.sort(key=get_page_number)
            images = [f"/static/images/{f}" for f in files]
            return jsonify({'images': images})
        return jsonify({'images': []})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'pdf' not in request.files:
        return 'No se envió ningún archivo PDF', 400
    
    pdf_file = request.files['pdf']
    if pdf_file.filename == '':
        return 'Nombre de archivo inválido', 400

    if allowed_file(pdf_file.filename):
        filename = secure_filename(pdf_file.filename)
        pdf_path = os.path.join(UPLOAD_FOLDER, filename)
        pdf_file.save(pdf_path)

        # Limpiar imágenes anteriores y hotspots
        for f in os.listdir(IMAGES_FOLDER):
            os.remove(os.path.join(IMAGES_FOLDER, f))
        
        # Limpiar productos y popups anteriores
        for folder in [PRODUCTS_FOLDER, POPUP_FOLDER]:
            for f in os.listdir(folder):
                file_path = os.path.join(folder, f)
                if os.path.isfile(file_path):
                    os.remove(file_path)
        
        # Limpiar archivos de configuración
        for config_file in [HOTSPOTS_FILE, cupon_delivery_FILE]:
            if os.path.exists(config_file):
                os.remove(config_file)

        # Convertir PDF a imágenes JPG con alta calidad
        try:
            # Procesamiento secuencial con PyMuPDF
            import fitz  # PyMuPDF
            
            pdf_document = fitz.open(pdf_path)
            total_pages = len(pdf_document)
            
            for page_num in range(total_pages):
                page = pdf_document.load_page(page_num)
                mat = fitz.Matrix(2.0, 2.0)  # 2x zoom ≈ 200 DPI
                pix = page.get_pixmap(matrix=mat)
                
                output_path = os.path.join(IMAGES_FOLDER, f'page_{page_num + 1}.webp')
                pix.save(output_path)
            
            pdf_document.close()
        
        except ImportError:
            # Fallback: usar pdftoppm con procesamiento secuencial
            try:
                total_pages_result = subprocess.run(
                    ['pdfinfo', pdf_path],
                    capture_output=True,
                    text=True
                )
                
                total_pages = 1
                if total_pages_result.returncode == 0:
                    for line in total_pages_result.stdout.split('\n'):
                        if 'Pages:' in line:
                            total_pages = int(line.split(':')[1].strip())
                            break
                
                for page_num in range(1, total_pages + 1):
                    subprocess.run([
                        'pdftoppm',
                        '-jpeg',
                        '-jpegopt', 'quality=85',
                        '-r', '200',
                        '-f', str(page_num),
                        '-l', str(page_num),
                        pdf_path,
                        os.path.join(IMAGES_FOLDER, f'page_{page_num}')
                    ], check=True)
                    
                    generated_file = os.path.join(IMAGES_FOLDER, f'page_{page_num}-1.jpg')
                    final_file = os.path.join(IMAGES_FOLDER, f'page_{page_num}.webp')
                    
                    if os.path.exists(generated_file):
                        os.rename(generated_file, final_file)
            
            except subprocess.CalledProcessError:
                return 'Error al convertir PDF. Instala PyMuPDF (pip install PyMuPDF) o pdftoppm.', 500
        
        except Exception as e:
            return f'Error al procesar PDF: {str(e)}', 500

        # Obtener lista final de imágenes generadas
        images = sorted([
            f"/static/images/{f}" 
            for f in os.listdir(IMAGES_FOLDER) if f.endswith('.jpg')
        ])
        return jsonify({'images': images})
    
    return 'Archivo no permitido', 400


@app.route('/static/products/<product_id>/<path:filename>')
def serve_product_image_wildcard(product_id, filename):
    """Servir imágenes de productos con comodín para el primer archivo que coincida"""
    product_folder = os.path.join(PRODUCTS_FOLDER, secure_filename(product_id))
    if os.path.exists(product_folder):
        # Si filename contiene *, buscar el primer archivo que coincida con el patrón
        if '*' in filename:
            pattern = filename.replace('*', '')
            for file in os.listdir(product_folder):
                if pattern in file:
                    return send_from_directory(product_folder, file)
        else:
            return send_from_directory(product_folder, filename)
    return '', 404

@app.route('/upload_product_images', methods=['POST'])
def upload_product_images():
    try:
        if 'images' not in request.files:
            return jsonify({'error': 'No se encontraron imágenes'}), 400
        
        files = request.files.getlist('images')
        product_id = request.form.get('product_id')
        attribute_type = request.form.get('attribute_type')
        attribute_value = request.form.get('attribute_value')
        
        if not all([product_id, attribute_type, attribute_value]):
            return jsonify({'error': 'Faltan datos requeridos'}), 400
        
        # Crear carpeta del producto
        product_folder = os.path.join('static', 'products', product_id)
        os.makedirs(product_folder, exist_ok=True)
        
        uploaded_files = []
        
        for i, file in enumerate(files):
            if file and file.filename:
                # Limpiar el nombre del archivo
                original_name = secure_filename(file.filename)
                file_extension = os.path.splitext(original_name)[1].lower()
                
                # Crear nombre de archivo más limpio
                base_name = product_id.replace("product_", "")
                
                if attribute_type == 'main':
                    filename = f"{base_name}-main{file_extension}"
                else:
                    # Limpiar attribute_value para nombres de archivo
                    clean_value = attribute_value.lower().replace(' ', '_').replace('/', '_')
                    suffix = f"-{i+1}" if len(files) > 1 else ""
                    filename = f"{base_name}-{attribute_type}-{clean_value}{suffix}{file_extension}"
                
                filepath = os.path.join(product_folder, filename)
                file.save(filepath)
                
                uploaded_files.append({
                    'filename': filename,
                    'path': filepath.replace('\\', '/'),
                    'url': f"/static/products/{product_id}/{filename}"
                })
        
        return jsonify({
            'success': True,
            'files': uploaded_files,
            'message': f'Se subieron {len(uploaded_files)} archivos',
            'product_folder': product_folder
        })
        
    except Exception as e:
        print(f"Error en upload_product_images: {str(e)}")
        return jsonify({'error': f'Error al subir imágenes: {str(e)}'}), 500

@app.route('/upload_popup_image', methods=['POST'])
def upload_popup_image():
    """Subir imagen para popup"""
    try:
        print("=== DEBUG POPUP UPLOAD ===")
        print(f"Files: {list(request.files.keys())}")
        print(f"Form data: {dict(request.form)}")
        
        if 'image' not in request.files:
            print("ERROR: No image in files")
            return jsonify({'error': 'No se envió imagen'}), 400
        
        image = request.files['image']
        page_number = request.form.get('page_number')
        popup_name = request.form.get('popup_name', 'popup')
        
        print(f"Image: {image.filename}")
        print(f"Page: {page_number}")
        print(f"Name: {popup_name}")
        
        if not page_number:
            print("ERROR: No page number")
            return jsonify({'error': 'Número de página requerido'}), 400
        
        if image and allowed_file(image.filename, ALLOWED_IMAGE_EXTENSIONS):
            ext = image.filename.rsplit('.', 1)[1].lower()
            filename = f"popup_page_{page_number}_{secure_filename(popup_name)}_{uuid.uuid4().hex[:8]}.{ext}"
            filepath = os.path.join(POPUP_FOLDER, filename)
            
            # Guardar imagen
            image.save(filepath)
            
            # Redimensionar a 800x800
            try:
                with Image.open(filepath) as img:
                    img = img.resize((800, 800), Image.Resampling.LANCZOS)
                    img.save(filepath)
            except Exception as e:
                print(f"Error redimensionando imagen popup: {e}")
            
            return jsonify({
                'success': True,
                'filename': filename,
                'path': f"/static/popup/{filename}",
                'message': 'Imagen de popup subida exitosamente'
            })
        
        return jsonify({'error': 'Formato de imagen no válido'}), 400
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    
@app.route('/get_popups_json', methods=['GET'])
def get_popups_json():
    try:
        popup_json_path = 'static/popup.json'  # ← CAMBIO AQUÍ
        if os.path.exists(popup_json_path):
            with open(popup_json_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            return jsonify(data)
        else:
            return jsonify({"popups": []}), 200
    except Exception as e:
        return jsonify({"popups": []}), 200
    
    
@app.route('/save_popups_json', methods=['POST'])
def save_popups_json():
    try:
        data = request.get_json()
        
        if not data or 'popups' not in data:
            return jsonify({"error": "Datos inválidos"}), 400
        
        popup_json_path = 'static/popup.json'  # ← CAMBIO AQUÍ
        
        # Asegurar que la carpeta static existe
        os.makedirs('static', exist_ok=True)
        
        # Crear backup si existe
        if os.path.exists(popup_json_path):
            backup_path = f"{popup_json_path}.backup"
            import shutil
            shutil.copy2(popup_json_path, backup_path)
        
        # Guardar nuevo archivo
        with open(popup_json_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        
        return jsonify({
            "success": True, 
            "message": "Popups guardados exitosamente",
            "count": len(data['popups'])
        })
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    

@app.route('/save_hotspots', methods=['POST'])
def save_hotspots():
    """Guardar hotspots con información extendida de productos - VERSIÓN MEJORADA"""
    try:
        hotspots_data = request.json
        
        # print(f"=== DEBUG SAVE HOTSPOTS ===")
        # print(f"Recibidos {len(hotspots_data)} hotspots")
        
        # NUEVO: Validación y debugging más detallado
        for i, hotspot in enumerate(hotspots_data):
            # print(f"Hotspot {i+1}:")
            # print(f"  - ID: {hotspot.get('id')}")
            # print(f"  - Page: {hotspot.get('page')}")
            # print(f"  - Type: {hotspot.get('type')}")
            # print(f"  - Name: {hotspot.get('name', 'NO_NAME')}")
            # print(f"  - Product Type: {hotspot.get('type', 'NO_PRODUCT_TYPE')} ({'variable' if hotspot.get('variants') else 'simple'})")
            
            # Validar campos requeridos
            required_fields = ['page', 'x_percent', 'y_percent', 'type']
            missing_fields = [field for field in required_fields if field not in hotspot]
            if missing_fields:
                # print(f"  - ADVERTENCIA: Campos faltantes: {missing_fields}")
                return jsonify({'error': f'Hotspot {i+1} tiene campos faltantes: {missing_fields}'}), 400
            
            # NUEVO: Validar estructura de productos variables
            if hotspot.get('type') == 'variable':
                if not hotspot.get('variants'):
                    # print(f"  - ADVERTENCIA: Producto variable sin variantes")
                    pass
                else:
                    # print(f"  - Variantes: {list(hotspot['variants'].keys())}")
                    pass
        
        # print(f"=== GUARDANDO EN: {HOTSPOTS_FILE} ===")
        
        with open(HOTSPOTS_FILE, 'w', encoding='utf-8') as f:
            json.dump(hotspots_data, f, ensure_ascii=False, indent=2)
        
        # print("Hotspots guardados exitosamente")
        return jsonify({'success': True, 'count': len(hotspots_data)})
        
    except Exception as e:
        # print(f"ERROR en save_hotspots: {str(e)}")
        return jsonify({'error': str(e)}), 500



@app.route('/debug_hotspots', methods=['GET'])
def debug_hotspots():
    """NUEVA RUTA: Endpoint de debugging para verificar hotspots"""
    try:
        if not os.path.exists(HOTSPOTS_FILE):
            return jsonify({'error': 'No existe archivo de hotspots'}), 404
        
        with open(HOTSPOTS_FILE, 'r', encoding='utf-8') as f:
            hotspots_data = json.load(f)
        
        debug_info = {
            'total_hotspots': len(hotspots_data),
            'hotspots_by_type': {},
            'hotspots_by_page': {},
            'hotspots_detail': []
        }
        
        for hotspot in hotspots_data:
            # Contar por tipo
            hotspot_type = hotspot.get('type', 'unknown')
            debug_info['hotspots_by_type'][hotspot_type] = debug_info['hotspots_by_type'].get(hotspot_type, 0) + 1
            
            # Contar por página
            page = str(hotspot.get('page', 'unknown'))
            debug_info['hotspots_by_page'][page] = debug_info['hotspots_by_page'].get(page, 0) + 1
            
            # Detalle de cada hotspot
            debug_info['hotspots_detail'].append({
                'id': hotspot.get('id'),
                'page': hotspot.get('page'),
                'type': hotspot.get('type'),
                'name': hotspot.get('name', 'NO_NAME'),
                'product_type': 'variable' if hotspot.get('variants') else 'simple',
                'has_variants': bool(hotspot.get('variants')),
                'variants_count': len(hotspot.get('variants', {}))
            })
        
        return jsonify(debug_info)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    

@app.route('/load_hotspots', methods=['GET'])
def load_hotspots():
    """Cargar hotspots desde archivo JSON"""
    try:
        if os.path.exists(HOTSPOTS_FILE):
            with open(HOTSPOTS_FILE, 'r', encoding='utf-8') as f:
                hotspots_data = json.load(f)
            return jsonify(hotspots_data)
        return jsonify([])
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/save_cupon_delivery', methods=['POST'])
def save_cupon_delivery_route():
    """Guardar configuración del catálogo (códigos de descuento, delivery, popups)"""
    try:
        config_data = request.json
        save_cupon_delivery(config_data)
        return jsonify({'success': True, 'message': 'Configuración guardada exitosamente'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/get_cupon_delivery', methods=['GET'])
def get_cupon_delivery():
    """Obtener configuración actual del catálogo"""
    try:
        config = load_cupon_delivery()
        return jsonify(config)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/get_product_images/<product_id>/<attribute_type>/<attribute_value>')
def get_product_images(product_id, attribute_type, attribute_value):
    """Buscar imágenes de productos con el nuevo sistema de nombres"""
    try:
        product_folder = os.path.join('static', 'products', product_id)
        
        if not os.path.exists(product_folder):
            return jsonify({'images': []})
        
        # Crear patrones de búsqueda más flexibles
        base_name = product_id.split('-')[0] if '-' in product_id else product_id
        
        if attribute_type == 'main':
            patterns = [f"{base_name}-main.*", f"{product_id}-main.*"]
        else:
            clean_value = attribute_value.replace(' ', '_').replace('/', '_')
            patterns = [
                f"{base_name}-{attribute_type}-{clean_value}*.*",
                f"{product_id}-{attribute_type}-{clean_value}*.*",
                f"{base_name}-{attribute_type}-{attribute_value}*.*"
            ]
        
        images = []
        for filename in os.listdir(product_folder):
            for pattern in patterns:
                if fnmatch.fnmatch(filename.lower(), pattern.lower()):
                    images.append({
                        'filename': filename,
                        'path': f"/static/products/{product_id}/{filename}",
                        'attribute_type': attribute_type,
                        'attribute_value': attribute_value
                    })
                    break
        
        print(f"Encontradas {len(images)} imágenes para {product_id}/{attribute_type}/{attribute_value}")
        return jsonify({'images': images})
        
    except Exception as e:
        print(f"Error en get_product_images: {str(e)}")
        return jsonify({'error': str(e)}), 500
    

@app.route('/generate_catalog')
def generate_catalog():
    """Generar catálogo HTML final para el cliente"""
    try:
        if not os.path.exists(HOTSPOTS_FILE):
            return jsonify({'error': 'No hay hotspots guardados'}), 400
        
        with open(HOTSPOTS_FILE, 'r', encoding='utf-8') as f:
            hotspots_data = json.load(f)
        
        cupon_delivery = load_cupon_delivery()
        
        # 🔥 SOLUCIÓN: Ordenar imágenes numéricamente, no alfabéticamente
        files = [f for f in os.listdir(IMAGES_FOLDER) if f.endswith('.jpg')]
        
        def get_page_number(filename):
            try:
                # Extraer número de page_X.jpg
                return int(filename.split('_')[1].split('.')[0])
            except:
                return 0
        
        images = sorted(files, key=get_page_number)  # ← CORRECCIÓN PRINCIPAL
        
        # Generar HTML del catálogo
        catalog_html = generate_catalog_html(images, hotspots_data, cupon_delivery)
        
        # Guardar HTML en la carpeta catalogs
        catalog_filename = f"catalog_{uuid.uuid4().hex[:8]}.html"
        catalog_path = os.path.join(CATALOGS_FOLDER, catalog_filename)
        
        with open(catalog_path, 'w', encoding='utf-8') as f:
            f.write(catalog_html)
        
        return jsonify({
            'catalog_url': f'/static/catalogs/{catalog_filename}',
            'download_url': f'/download_catalog/{catalog_filename}',
            'message': 'Catálogo generado exitosamente'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/upload_variable_product_images', methods=['POST'])
def upload_variable_product_images():
    """Subir imágenes para productos variables (una imagen por color)"""
    try:
        if 'images' not in request.files:
            return jsonify({'error': 'No se encontraron imágenes'}), 400
        
        files = request.files.getlist('images')
        product_id = request.form.get('product_id')
        color_name = request.form.get('color_name')
        is_variable = request.form.get('is_variable', 'false')
        
        if not all([product_id, color_name]):
            return jsonify({'error': 'Faltan datos requeridos (product_id, color_name)'}), 400
        
        # Crear carpeta del producto
        product_folder = os.path.join('static', 'products', product_id)
        os.makedirs(product_folder, exist_ok=True)
        
        uploaded_files = []
        
        for i, file in enumerate(files):
            if file and file.filename:
                original_name = secure_filename(file.filename)
                file_extension = os.path.splitext(original_name)[1].lower()
                
                # Para productos variables: {base_name}-variable-{color_name}.jpg
                base_name = product_id.replace("product_", "")
                clean_color = color_name.lower().replace(' ', '_').replace('/', '_')
                suffix = f"-{i+1}" if len(files) > 1 else ""
                filename = f"{base_name}-variable-{clean_color}{suffix}{file_extension}"
                
                filepath = os.path.join(product_folder, filename)
                file.save(filepath)
                
                # Redimensionar imagen a 800x800
                try:
                    with Image.open(filepath) as img:
                        if img.mode != 'RGB':
                            img = img.convert('RGB')
                        img = img.resize((800, 800), Image.Resampling.LANCZOS)
                        img.save(filepath, 'JPEG', quality=85, optimize=True)
                except Exception as e:
                    print(f"Error redimensionando imagen: {e}")
                
                uploaded_files.append({
                    'filename': filename,
                    'path': filepath.replace('\\', '/'),
                    'url': f"/static/products/{product_id}/{filename}",
                    'color': color_name
                })
        
        return jsonify({
            'success': True,
            'files': uploaded_files,
            'message': f'Se subieron {len(uploaded_files)} archivos para color: {color_name}',
            'product_folder': product_folder
        })
        
    except Exception as e:
        print(f"Error en upload_variable_product_images: {str(e)}")
        return jsonify({'error': f'Error al subir imágenes: {str(e)}'}), 500

@app.route('/download_catalog/<filename>')
def download_catalog(filename):
    """Descargar archivo de catálogo"""
    try:
        return send_from_directory(CATALOGS_FOLDER, filename, as_attachment=True)
    except Exception as e:
        return jsonify({'error': 'Archivo no encontrado'}), 404

def generate_catalog_html(images, hotspots_data, cupon_delivery):
    """Genera el HTML completo del catálogo para el cliente - VERSIÓN CON LAZY LOADING"""

    # Leer el template HTML
    template_path = os.path.join('templates', 'catalog_template.html')
    with open(template_path, 'r', encoding='utf-8') as f:
        html_template = f.read()

    # NO GENERAR HTML DE PÁGINAS - se cargarán dinámicamente
    # Solo pasar un contenedor vacío
    pages_html = "<!-- Las páginas se cargan dinámicamente con JavaScript -->"

    return html_template.replace('{PAGES_HTML}', pages_html)\
                      .replace('{HOTSPOTS_DATA}', json.dumps(hotspots_data, ensure_ascii=False))\
                      .replace('{CATALOG_CONFIG}', json.dumps(cupon_delivery, ensure_ascii=False))

# 2. AGREGAR nueva ruta para obtener información de una página específica
@app.route('/api/get_page_info/<int:page_number>')
def get_page_info(page_number):
    """API para obtener información de una página específica (imagen y hotspots)"""
    try:
        # Verificar si existe la imagen de la página
        image_path = os.path.join(IMAGES_FOLDER, f'page_{page_number}.jpg')
        if not os.path.exists(image_path):
            return jsonify({'error': 'Página no encontrada'}), 404
        
        # Cargar hotspots de esta página
        page_hotspots = []
        if os.path.exists(HOTSPOTS_FILE):
            with open(HOTSPOTS_FILE, 'r', encoding='utf-8') as f:
                all_hotspots = json.load(f)
                page_hotspots = [h for h in all_hotspots if h.get('page') == page_number]
        
        return jsonify({
            'page_number': page_number,
            'image_url': f'/static/images/page_{page_number}.jpg',
            'hotspots': page_hotspots
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    
# 3. AGREGAR nueva ruta para verificar si una página existe
@app.route('/api/check_page/<int:page_number>')
def check_page_exists(page_number):
    """API para verificar si existe una página específica"""
    try:
        image_path = os.path.join(IMAGES_FOLDER, f'page_{page_number}.jpg')
        exists = os.path.exists(image_path)
        return jsonify({'exists': exists, 'page_number': page_number})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# Rutas para servir archivos estáticos
@app.route('/static/images/<filename>')
def serve_image(filename):
    return send_from_directory(IMAGES_FOLDER, filename)

@app.route('/static/products/<product_id>/<filename>')
def serve_product_image(product_id, filename):
    product_folder = os.path.join(PRODUCTS_FOLDER, secure_filename(product_id))
    return send_from_directory(product_folder, filename)

@app.route('/static/popup/<filename>')
def serve_popup_image(filename):
    return send_from_directory(POPUP_FOLDER, filename)

@app.route('/static/catalogs/<filename>')
def serve_catalog(filename):
    return send_from_directory(CATALOGS_FOLDER, filename)

@app.route('/static/<filename>')
def serve_static(filename):
    return send_from_directory('static', filename)

if __name__ == '__main__':
    app.run(debug=True)