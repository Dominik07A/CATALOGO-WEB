// VARIABLES GLOBALES
let hotspots = [];
let activeHotspotMode = null;
let activeHotspotType = null;
let existingImages = [];
let catalogConfig = {};
let currentProductData = {};
let currentPageForPopup = null;
let productType = 'simple';
let variableProductData = {};
let variableImageData = {};
let currentPrimaryAttributeType = null;
let currentPrimaryAttribute = null;


// INICIALIZACIÓN
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

async function initializeApp() {
    try {
        await loadCatalogConfig();
        await loadExistingData();
        setupEventListeners();
    } catch (error) {
        console.error('Error inicializando app:', error);
        showMessage('Error al inicializar la aplicación', 'error');
    }
}

async function loadCatalogConfig() {
    try {
        const response = await fetch('/get_cupon_delivery');
        if (response.ok) {
            catalogConfig = await response.json();
            updateConfigUI();
        }
    } catch (error) {
        console.log('Configuración no encontrada, usando valores por defecto');
        catalogConfig = {
            discount_codes: [],
            delivery_cost: 10.0,
            popups: {}
        };
    }
}


async function loadExistingData() {
    try {
        // Cargar imágenes existentes
        const imagesResponse = await fetch('/api/get_images');
        if (imagesResponse.ok) {
            const data = await imagesResponse.json();
            existingImages = data.images;
        }

        // Cargar hotspots existentes
        const hotspotsResponse = await fetch('/load_hotspots');
        if (hotspotsResponse.ok) {
            hotspots = await hotspotsResponse.json();
        }

        // Cargar popups del JSON
        const popupsFromJson = await loadPopupsFromJson();
        
        // Si hay imágenes, mostrar editor
        if (existingImages.length > 0) {
            loadImages(existingImages);
            switchTab('editor');
        }
    } catch (error) {
        console.log('No hay datos existentes');
    }
}

function setupEventListeners() {
    // Upload form
    document.getElementById('uploadForm').addEventListener('submit', handlePDFUpload);
    
    // Generate button
    document.getElementById('generateHtmlBtn').addEventListener('click', generateCatalog);
    
    // File input label update
    document.getElementById('pdfFile').addEventListener('change', updateFileLabel);
    
    // Popup image preview
    document.getElementById('popupImageInput').addEventListener('change', previewPopupImage);
    
    // Color picker
    document.querySelectorAll('.color-option').forEach(option => {
        option.addEventListener('click', toggleColorSelection);
    });
}

// TAB MANAGEMENT
function switchTab(tabName, clickedButton = null) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remove active class from all buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected tab
    document.getElementById(tabName + 'Tab').classList.add('active');
    
    // Add active class to clicked button
    if (clickedButton) {
        clickedButton.classList.add('active');
    } else if (event && event.target) {
        event.target.classList.add('active');
    }
}

function addPrimaryAttribute() {
    const primaryType = document.getElementById('primaryAttributeType').value;
    
    if (!primaryType) {
        showMessage('Selecciona un tipo de atributo principal', 'error');
        return;
    }
    
    let attributeName, attributeValue, attributeData;
    
    if (primaryType === 'color') {
        const colorInput = document.getElementById('variableColorInput');
        const colorNameInput = document.getElementById('variableColorNameInput');
        attributeName = colorNameInput.value.trim();
        attributeValue = colorInput.value;
        
        if (!attributeName) {
            showMessage('Ingresa un nombre para el color', 'error');
            return;
        }
        
        attributeData = { name: attributeName, value: attributeValue, type: 'color' };
        
        // Limpiar inputs
        colorNameInput.value = '';
        colorInput.value = '#ff4444';
    } else {
        const textInput = document.getElementById('variablePrimaryInput');
        attributeName = textInput.value.trim();
        
        if (!attributeName) {
            showMessage(`Ingresa un ${primaryType}`, 'error');
            return;
        }
        
        attributeData = { name: attributeName, value: attributeName, type: primaryType };
        textInput.value = '';
    }
    
    // Verificar duplicados
    if (variableProductData[attributeName]) {
        showMessage(`Este ${primaryType} ya existe`, 'error');
        return;
    }
    
    // Guardar atributo actual si existe
    if (currentPrimaryAttribute) {
        saveCurrentPrimaryAttribute();
    }
    
    // Establecer nuevo atributo principal
    currentPrimaryAttributeType = primaryType;
    currentPrimaryAttribute = attributeData;
    currentPrimaryAttribute.secondaryAttributes = [];
    clearSecondarySection();
    
    // Mostrar sección secundaria
    document.getElementById('secondaryAttributeSection').style.display = 'block';
    document.getElementById('currentVariantInfo').innerHTML = 
        `<span>Configurando: ${attributeName} (${primaryType})</span>`;
    
    // Actualizar opciones secundarias
    updateSecondaryOptions();
    updateVariableImageUploadSection();
}

function updateSecondaryOptions() {
    const secondarySelect = document.getElementById('secondaryAttributeType');
    const currentPrimary = currentPrimaryAttributeType;
    
    // Limpiar opciones
    secondarySelect.innerHTML = '<option value="">Seleccionar...</option>';
    
    // Agregar opciones que no sean la principal
    const allOptions = [
        { value: 'color', text: 'Colores' },
        { value: 'talla', text: 'Tallas' },
        { value: 'modelo', text: 'Modelos' }
    ];
    
    allOptions.forEach(option => {
        if (option.value !== currentPrimary) {
            const optionElement = document.createElement('option');
            optionElement.value = option.value;
            optionElement.textContent = option.text;
            secondarySelect.appendChild(optionElement);
        }
    });
}

function showPrimaryInput() {
    const type = document.getElementById('primaryAttributeType').value;
    const colorInputs = document.getElementById('colorInputs');
    const textInputs = document.getElementById('textInputs');
    const primarySection = document.getElementById('primaryInputSection');
    const textInput = document.getElementById('variablePrimaryInput');
    
    // Ocultar todo primero
    if (colorInputs) colorInputs.style.display = 'none';
    if (textInputs) textInputs.style.display = 'none';
    if (primarySection) primarySection.style.display = 'none';
    
    if (type) {
        // Mostrar la sección principal
        primarySection.style.display = 'block';
        
        if (type === 'color') {
            // Mostrar inputs de color
            colorInputs.style.display = 'block';
            console.log('Mostrando inputs de color para variable');
        } else {
            // Mostrar input de texto
            textInputs.style.display = 'block';
            if (textInput) {
                textInput.placeholder = `Agregar ${type} (ej: ${type === 'talla' ? 'S, M, L' : 'Clásico, Premium'})`;
            }
        }
    }
}

function saveCurrentPrimaryAttribute() {
    if (currentPrimaryAttribute && currentPrimaryAttribute.secondaryAttributes && currentPrimaryAttribute.secondaryAttributes.length > 0) {
        // Guardar en el objeto de datos variables
        variableProductData[currentPrimaryAttribute.name] = {
            color: currentPrimaryAttribute.value,
            colorName: currentPrimaryAttribute.name,
            attributes: currentPrimaryAttribute.secondaryAttributes,
            attributeType: document.getElementById('secondaryAttributeType').value || 'talla'
        };
        
        updateVariantsList();
    }
}
function showSecondaryInput() {
    const type = document.getElementById('secondaryAttributeType').value;
    const colorInputs = document.getElementById('secondaryColorInputs');
    const textInputs = document.getElementById('secondaryTextInputs');
    const section = document.getElementById('secondaryInputSection');
    const textInput = document.getElementById('secondaryAttributeInput');
    
    // Ocultar todo primero
    if (colorInputs) colorInputs.style.display = 'none';
    if (textInputs) textInputs.style.display = 'none';
    if (section) section.style.display = 'none';
    
    if (type) {
        section.style.display = 'block';
        
        if (type === 'color') {
            // Mostrar inputs de color para secundario
            colorInputs.style.display = 'block';
        } else {
            // Mostrar input de texto
            textInputs.style.display = 'block';
            if (textInput) {
                textInput.placeholder = `Agregar ${type === 'talla' ? 'talla (ej: S, M, L)' : 'modelo (ej: Clásico, Premium)'}`;
            }
        }
    }
}
function addSecondaryAttribute() {
    const secondaryType = document.getElementById('secondaryAttributeType').value;
    
    if (!currentPrimaryAttribute || !secondaryType) return;
    
    let attributeValue, attributeData;
    
    if (secondaryType === 'color') {
        // Para colores secundarios
        const colorInput = document.getElementById('secondaryColorInput');
        const colorNameInput = document.getElementById('secondaryColorNameInput');
        const colorName = colorNameInput.value.trim();
        const colorValue = colorInput.value;
        
        if (!colorName) {
            showMessage('Ingresa un nombre para el color', 'error');
            return;
        }
        
        attributeValue = colorName;
        attributeData = { name: colorName, value: colorValue, type: 'color' };
        
        // Limpiar inputs
        colorNameInput.value = '';
        colorInput.value = '#ff4444';
    } else {
        // Para tallas/modelos
        const input = document.getElementById('secondaryAttributeInput');
        attributeValue = input.value.trim();
        
        if (!attributeValue) return;
        
        attributeData = { name: attributeValue, value: attributeValue, type: secondaryType };
        input.value = '';
    }
        if (currentPrimaryAttribute.secondaryAttributes.some(attr => {
            const existingName = typeof attr === 'string' ? attr : attr.name;
            return existingName === attributeValue;
        })) {
            showMessage('Este valor ya existe', 'error');
            return;
        }
    currentPrimaryAttribute.secondaryAttributes.push(attributeData);
    
    // Mostrar en la interfaz
    const container = document.getElementById('secondaryAttributeValues');
    const attrDiv = document.createElement('div');
    attrDiv.className = 'attribute-value';
    
    if (secondaryType === 'color') {
        attrDiv.innerHTML = `
            <div class="color-circle" style="background-color: ${attributeData.value}; width: 20px; height: 20px; border-radius: 50%; display: inline-block; margin-right: 8px; border: 2px solid #ddd;"></div>
            <span>${attributeValue}</span>
            <button type="button" class="remove-attr-btn" onclick="removeSecondaryAttribute('${attributeValue}')">×</button>
        `;
    } else {
        attrDiv.innerHTML = `
            <span>${attributeValue}</span>
            <button type="button" class="remove-attr-btn" onclick="removeSecondaryAttribute('${attributeValue}')">×</button>
        `;
    }
    
    container.appendChild(attrDiv);
}


function clearSecondarySection() {
    // Limpiar valores secundarios mostrados
    document.getElementById('secondaryAttributeValues').innerHTML = '';
    
    // Limpiar inputs
    const textInput = document.getElementById('secondaryAttributeInput');
    const colorNameInput = document.getElementById('secondaryColorNameInput');
    const colorInput = document.getElementById('secondaryColorInput');
    
    if (textInput) textInput.value = '';
    if (colorNameInput) colorNameInput.value = '';
    if (colorInput) colorInput.value = '#ff4444';
    
    // Resetear selects
    document.getElementById('secondaryAttributeType').value = '';
    document.getElementById('secondaryInputSection').style.display = 'none';
}


function removeSecondaryAttribute(value) {
    if (currentPrimaryAttribute) {
        // CORRECCIÓN: Filtrar por nombre del atributo, no por referencia directa
        currentPrimaryAttribute.secondaryAttributes = 
            currentPrimaryAttribute.secondaryAttributes.filter(attr => {
                // Si es un objeto, comparar por nombre; si es string, comparar directamente
                const attrName = typeof attr === 'object' ? attr.name : attr;
                return attrName !== value;
            });
        
        // Actualizar interfaz completamente
        const container = document.getElementById('secondaryAttributeValues');
        container.innerHTML = '';
        
        // Recrear todos los elementos
        currentPrimaryAttribute.secondaryAttributes.forEach(attr => {
            const secondaryType = document.getElementById('secondaryAttributeType').value;
            const attrDiv = document.createElement('div');
            attrDiv.className = 'attribute-value';
            
            const attrName = typeof attr === 'object' ? attr.name : attr;
            
            if (secondaryType === 'color' && typeof attr === 'object' && attr.value) {
                attrDiv.innerHTML = `
                    <div class="color-circle" style="background-color: ${attr.value}; width: 20px; height: 20px; border-radius: 50%; display: inline-block; margin-right: 8px; border: 2px solid #ddd;"></div>
                    <span>${attrName}</span>
                    <button type="button" class="remove-attr-btn" onclick="removeSecondaryAttribute('${attrName}')">×</button>
                `;
            } else {
                attrDiv.innerHTML = `
                    <span>${attrName}</span>
                    <button type="button" class="remove-attr-btn" onclick="removeSecondaryAttribute('${attrName}')">×</button>
                `;
            }
            
            container.appendChild(attrDiv);
        });
    }
}

function updateVariantsList() {
    const container = document.getElementById('variantsList');
    container.innerHTML = '';
    
    Object.keys(variableProductData).forEach(colorName => {
        const variant = variableProductData[colorName];
        const variantDiv = document.createElement('div');
        variantDiv.className = 'variant-item';
        
        // Extraer solo los nombres de los atributos secundarios
        const attributeNames = variant.attributes.map(attr => {
            // Si es un objeto, extraer el nombre, si es string, usarlo directamente
            return typeof attr === 'object' ? attr.name : attr;
        });
        
        variantDiv.innerHTML = `
            <div style="display: flex; align-items: center; margin-bottom: 10px;">
                <div style="width: 20px; height: 20px; background: ${variant.color}; border-radius: 50%; margin-right: 10px;"></div>
                <strong>${variant.colorName}</strong>
                <button type="button" class="remove-attr-btn" onclick="removeVariant('${colorName}')" style="margin-left: auto;">×</button>
            </div>
            <div style="margin-left: 30px; color: #666;">
                ${variant.attributeType}: ${attributeNames.join(', ')}
            </div>
        `;
        container.appendChild(variantDiv);
    });
    
    // Actualizar sección de imágenes
    updateVariableImageUploadSection();
}
function updateVariableImageUploadSection() {
    let imageSection = document.getElementById('variableImageUpload');
    
    if (!imageSection) {
        // Crear la sección dentro del contenedor de atributos variables
        const variableContainer = document.getElementById('variableAttributes');
        imageSection = document.createElement('div');
        imageSection.id = 'variableImageUpload';
        imageSection.className = 'image-upload-section';
        imageSection.innerHTML = '<h3>📸 Imágenes del Producto (800x800px)</h3><p style="color: #666; margin-bottom: 15px;">Sube una imagen para cada color creado</p><div id="colorImageInputs"></div>';
        
        // Insertarlo al final del contenedor variable
        variableContainer.appendChild(imageSection);
    }
    
    const container = document.getElementById('colorImageInputs');
    if (!container) return;
    
    // Obtener colores existentes para no duplicar inputs
    const existingInputs = Array.from(container.querySelectorAll('[data-variable-color]'))
                                .map(input => input.getAttribute('data-variable-color'));
    
    // Agregar inputs para colores que no tienen input aún
    const allColors = [...Object.keys(variableProductData)];
    if (currentPrimaryAttribute && currentPrimaryAttribute.name && !allColors.includes(currentPrimaryAttribute.name)) {
        allColors.push(currentPrimaryAttribute.name);
    }
    
    allColors.forEach(colorName => {
        if (!existingInputs.includes(colorName)) {
            const variant = variableProductData[colorName] || currentPrimaryAttribute;
            if (!variant) return;
            
            const colorDiv = document.createElement('div');
            colorDiv.className = 'form-group';
            colorDiv.innerHTML = `
                <label class="form-label" style="display: flex; align-items: center; gap: 8px;">
                    <div style="width: 20px; height: 20px; background: ${variant.value || variant.color}; border-radius: 50%; border: 2px solid #ddd;"></div>
                    Imagen para ${colorName}
                </label>
                <input type="file" class="form-input" accept="image/*" 
                       data-variable-color="${colorName}"
                       onchange="previewVariableColorImage(this, '${colorName}')">
                <div class="image-preview" data-variable-color="${colorName}"></div>
            `;
            container.appendChild(colorDiv);
            
            // Restaurar preview si existe
            if (variableImageData[colorName]) {
                const preview = colorDiv.querySelector('.image-preview');
                preview.innerHTML = `
                    <div class="image-preview-item">
                        <img src="${variableImageData[colorName].preview}" alt="Preview ${colorName}">
                        <button type="button" class="remove-image-btn" onclick="removeVariablePreviewImage('${colorName}')">×</button>
                    </div>
                `;
            }
        }
    });
    
    // Mostrar la sección si hay colores
    imageSection.style.display = allColors.length > 0 ? 'block' : 'none';
}

function previewVariableColorImage(input, colorName) {
    const preview = document.querySelector(`.image-preview[data-variable-color="${colorName}"]`);
    if (!preview) return;
    
    if (input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            // Guardar datos de imagen en memoria
            variableImageData[colorName] = {
                file: input.files[0],
                preview: e.target.result
            };
            
            preview.innerHTML = `
                <div class="image-preview-item">
                    <img src="${e.target.result}" alt="Preview ${colorName}">
                    <button type="button" class="remove-image-btn" onclick="removeVariablePreviewImage('${colorName}')">×</button>
                </div>
            `;
        };
        reader.readAsDataURL(input.files[0]);
    } else {
        // Limpiar si no hay archivo
        delete variableImageData[colorName];
        preview.innerHTML = '';
    }
}
function removeVariant(colorName) {
    if (confirm(`¿Eliminar la variante ${colorName}?`)) {
        delete variableProductData[colorName];
        delete variableImageData[colorName]; // También limpiar imágenes
        
        // Remover input de imagen
        const colorInput = document.querySelector(`input[data-variable-color="${colorName}"]`);
        if (colorInput) {
            colorInput.closest('.form-group').remove();
        }
        
        updateVariantsList();
        showMessage(`Variante ${colorName} eliminada`, 'info');
        
        // Si no quedan variantes, ocultar sección de imágenes
        if (Object.keys(variableProductData).length === 0) {
            const imageSection = document.getElementById('variableImageUpload');
            if (imageSection) imageSection.style.display = 'none';
        }
    }
}
function removeVariablePreviewImage(colorName) {
    const input = document.querySelector(`input[data-variable-color="${colorName}"]`);
    const preview = document.querySelector(`.image-preview[data-variable-color="${colorName}"]`);
    
    if (input) input.value = '';
    if (preview) preview.innerHTML = '';
    
    // Limpiar de memoria
    delete variableImageData[colorName];
}

function toggleProductType() {
    const type = document.querySelector('input[name="productType"]:checked').value;
    productType = type;
    
    if (type === 'simple') {
        document.getElementById('simpleAttributes').style.display = 'block';
        document.getElementById('variableAttributes').style.display = 'none';
    } else {
        document.getElementById('simpleAttributes').style.display = 'none';
        document.getElementById('variableAttributes').style.display = 'block';
        resetVariableMode();
    }
}

function resetVariableMode() {
    currentPrimaryAttribute = null;
    currentPrimaryAttributeType = null;
    variableProductData = {};
    variableImageData = {};
    
    document.getElementById('primaryAttributeType').value = '';
    document.getElementById('primaryInputSection').style.display = 'none';
    document.getElementById('secondaryAttributeSection').style.display = 'none';
    document.getElementById('variantsList').innerHTML = '';
    document.getElementById('currentVariantInfo').innerHTML = '<span>Selecciona un atributo principal para comenzar</span>';
    
    const imageSection = document.getElementById('variableImageUpload');
    if (imageSection) {
        imageSection.style.display = 'none';
        document.getElementById('colorImageInputs').innerHTML = '';
    }
}

// PDF UPLOAD
async function handlePDFUpload(e) {
    e.preventDefault();
    
    const fileInput = document.getElementById('pdfFile');
    if (!fileInput.files.length) {
        showMessage('Por favor selecciona un archivo PDF', 'error');
        return;
    }

    showLoading(true);
    
    const formData = new FormData();
    formData.append('pdf', fileInput.files[0]);
    
    try {
        const response = await fetch('/upload', { 
            method: 'POST', 
            body: formData 
        });
        
        if (!response.ok) {
            throw new Error(await response.text());
        }
        
        const data = await response.json();
        existingImages = data.images;
        hotspots = [];
        
        loadImages(existingImages);
        switchTab('editor');
        showMessage('PDF convertido exitosamente', 'success');
        
    } catch (error) {
        showMessage(`Error al procesar PDF: ${error.message}`, 'error');
    } finally {
        showLoading(false);
    }
}

function cleanNameForPath(name) {
    return name.toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_]/g, '');
}

function validateAttributeSelection(type) {
    return true; // Simplificado, ajusta según tu lógica
}

function checkIfAttributeEmpty(type) {
    // Función simple para verificar si un atributo quedó vacío
    console.log(`Verificando si ${type} quedó vacío`);
    // Aquí puedes agregar lógica adicional si es necesaria
}

function getImageRelativeCoordinates(event, imageElement) {
    const imageRect = imageElement.getBoundingClientRect();
    const containerRect = imageElement.parentElement.getBoundingClientRect();
    
    // Coordenadas relativas a la imagen
    const imageX = event.clientX - imageRect.left;
    const imageY = event.clientY - imageRect.top;
    
    // Coordenadas relativas al contenedor (para renderizado)
    const containerX = imageRect.left - containerRect.left + imageX;
    const containerY = imageRect.top - containerRect.top + imageY;
    
    return {
        // Porcentajes relativos a la imagen (para guardar)
        imageXPercent: (imageX / imageRect.width) * 100,
        imageYPercent: (imageY / imageRect.height) * 100,
        
        // Porcentajes relativos al contenedor (para renderizar)
        containerXPercent: (containerX / containerRect.width) * 100,
        containerYPercent: (containerY / containerRect.height) * 100,
        
        // Datos para debugging
        imageRect: imageRect,
        containerRect: containerRect,
        rawX: imageX,
        rawY: imageY
    };
}


function addCustomColorNew() {
    const colorInput = document.getElementById('colorInput');
    const nameInput = document.getElementById('colorNameInput');
    
    if (!colorInput || !nameInput) {
        console.error('Elementos de color no encontrados');
        showMessage('Error: Elementos de color no encontrados', 'error');
        return;
    }
    
    const colorValue = colorInput.value;
    const colorName = nameInput.value.trim();
    
    if (!colorName) {
        showMessage('Por favor ingresa un nombre para el color', 'error');
        return;
    }
    
    // Verificar si ya existe
    const existingColors = document.querySelectorAll('#selectedColors .color-option-new');
    for (let existing of existingColors) {
        const existingName = existing.querySelector('.color-name').textContent.toLowerCase();
        if (existingName === colorName.toLowerCase()) {
            showMessage('Este color ya existe', 'error');
            return;
        }
    }
    
    const selectedColors = document.getElementById('selectedColors');
    if (!selectedColors) {
        console.error('Contenedor selectedColors no encontrado');
        return;
    }
    
    // Crear elemento de color con el MISMO ESTILO que tallas y modelos
    const colorOption = document.createElement('div');
    colorOption.className = 'attribute-value'; // CAMBIO IMPORTANTE: usar la misma clase que tallas
    colorOption.innerHTML = `
        <div class="color-circle" style="background-color: ${colorValue}; width: 20px; height: 20px; border-radius: 50%; display: inline-block; margin-right: 8px; border: 2px solid #ddd;"></div>
        <span class="color-name">${colorName}</span>
        <button type="button" class="remove-attr-btn" onclick="removeColorNew(this)">×</button>
    `;
    
    selectedColors.appendChild(colorOption);
    
    // Limpiar inputs
    nameInput.value = '';
    colorInput.value = '#ff4444';
    
    updateImageUploadSection();
    showMessage(`Color "${colorName}" agregado exitosamente`, 'success');
}

function removeColorNew(btn) {
    const colorName = btn.parentElement.querySelector('.color-name').textContent;
    btn.parentElement.remove();
    
    // NO llamar a checkIfAttributeEmpty ya que no existe - simplemente actualizar
    updateImageUploadSection();
    showMessage(`Color "${colorName}" eliminado`, 'info');
}

function updateFileLabel(e) {
    const label = document.querySelector('.file-input-label');
    if (e.target.files.length > 0) {
        label.textContent = `📄 ${e.target.files[0].name}`;
    } else {
        label.textContent = '📄 Seleccionar PDF';
    }
}

// IMAGES LOADING - VERSIÓN CORREGIDA
function loadImages(images) {
    const container = document.getElementById('pages-container');
    container.innerHTML = '';
    
    // SOLUCIÓN: Ordenar las imágenes por número de página antes de procesarlas
    const sortedImages = images.map(src => {
        const filename = src.split('/').pop();
        const pageNumber = parseInt(filename.split('_')[1].split('.')[0]);
        return { src, pageNumber };
    }).sort((a, b) => a.pageNumber - b.pageNumber); // Ordenar por número de página
    
    // Ahora crear los elementos en el orden correcto
    sortedImages.forEach(({ src, pageNumber }) => {
        createPageElement(src, pageNumber);
    });
    
    setTimeout(() => {
        renderAllHotspots();
    }, 500);
}

function createPageElement(src, pageNumber) {
    const container = document.getElementById('pages-container');
    
    const pageDiv = document.createElement('div');
    pageDiv.classList.add('page-container');
    pageDiv.setAttribute('data-page', pageNumber);

    const header = document.createElement('div');
    header.classList.add('page-header');
    header.textContent = `Página ${pageNumber}`;

    const img = document.createElement('img');
    img.src = src;
    img.classList.add('catalog-page');
    img.dataset.page = pageNumber;

    const controls = document.createElement('div');
    controls.classList.add('page-controls');

    // Hotspot Point Button
    const hotspotPointBtn = document.createElement('button');
    hotspotPointBtn.textContent = 'Hotspot Círculo';
    hotspotPointBtn.classList.add('control-btn', 'hotspot-point-btn');
    hotspotPointBtn.onclick = () => toggleHotspotMode(img, 'point', hotspotPointBtn);

    // Hotspot Button
    const hotspotButtonBtn = document.createElement('button');
    hotspotButtonBtn.textContent = 'Botón Carrito';
    hotspotButtonBtn.classList.add('control-btn', 'hotspot-button-btn');
    hotspotButtonBtn.onclick = () => toggleHotspotMode(img, 'button', hotspotButtonBtn);

    // Popup Button
    const popupBtn = document.createElement('button');
    popupBtn.textContent = '🎊 Configurar Popup';
    popupBtn.classList.add('control-btn', 'popup-btn');
    popupBtn.onclick = (e) => {
    e.stopPropagation();
    configurePopup(pageNumber);

    //VIDEO BOTON

    // En la función createPageElement, agregar después del botón popup:
    const videoBtn = document.createElement('button');
    videoBtn.textContent = '🎥 Agregar Video';
    videoBtn.classList.add('control-btn', 'video-btn');
    videoBtn.onclick = () => toggleVideoMode(img, videoBtn);

    // Agregar después de popupBtn:
    controls.appendChild(videoBtn);
    };

    // Save Button
    const saveBtn = document.createElement('button');
    saveBtn.textContent = '💾 Guardar Cambios';
    saveBtn.classList.add('control-btn', 'save-btn');
    saveBtn.onclick = saveHotspots;

    controls.appendChild(hotspotPointBtn);
    controls.appendChild(hotspotButtonBtn);
    controls.appendChild(popupBtn);
    controls.appendChild(saveBtn);

    pageDiv.appendChild(header);
    pageDiv.appendChild(img);
    pageDiv.appendChild(controls);
    container.appendChild(pageDiv);
}

// HOTSPOT MANAGEMENT
function toggleHotspotMode(img, type, btn) {
    // Desactivar todos los botones
    document.querySelectorAll('.control-btn').forEach(b => {
        b.classList.remove('active');
    });
    
    document.querySelectorAll('.catalog-page').forEach(i => {
        i.classList.remove('hotspot-mode');
        i.removeEventListener('click', handleImageClick);
    });

    if (activeHotspotMode === img && activeHotspotType === type) {
        // Desactivar
        activeHotspotMode = null;
        activeHotspotType = null;
    } else {
        // Activar
        activeHotspotMode = img;
        activeHotspotType = type;
        btn.classList.add('active');
        img.classList.add('hotspot-mode');
        img.addEventListener('click', handleImageClick);
    }
}

function handleImageClick(e) {
    if (activeHotspotMode !== e.target) return;
    
    e.preventDefault();
    e.stopPropagation();

    const coords = getImageRelativeCoordinates(e, e.target);
    
    const tempHotspotData = {
        page: e.target.dataset.page,
        x_percent: coords.imageXPercent,
        y_percent: coords.imageYPercent,
        type: activeHotspotType,  // Tipo visual original
        visual_type: activeHotspotType,  // ← NUEVO: Guardar explícitamente el tipo visual
        id: Date.now() + Math.random()
    };

    openProductModal(tempHotspotData);
}

// PRODUCT MODAL
function openProductModal(hotspotData) {
    currentProductData = hotspotData;
    
    document.getElementById('productHotspotId').value = hotspotData.id;
    document.getElementById('productHotspotType').value = hotspotData.type;
    
    // Limpiar formulario
    document.getElementById('productForm').reset();
    document.getElementById('productHotspotId').value = hotspotData.id;
    document.getElementById('productHotspotType').value = hotspotData.type;
    
    // Reset attribute selections
    resetAttributeSelections();
    
    document.getElementById('productModal').style.display = 'block';
}

function resetAttributeSelections() {
    // Reset colors predeterminados
    document.querySelectorAll('.color-option').forEach(option => {
        option.classList.remove('selected');
    });
    
    // Limpiar colores personalizados
    const selectedColors = document.getElementById('selectedColors');
    if (selectedColors) {
        selectedColors.innerHTML = '';
    }
    
    // Reset other attributes
    document.getElementById('tallaValues').innerHTML = '';
    document.getElementById('modeloValues').innerHTML = '';
    
    // Reset image upload area
    document.getElementById('attributeImageUpload').innerHTML = '';
    
    // MEJORADO: Reset productos variables completo
    resetVariableMode();
    
    // Reset radio buttons
    const simpleRadio = document.querySelector('input[name="productType"][value="simple"]');
    if (simpleRadio) simpleRadio.checked = true;
    toggleProductType();
}

function toggleColorSelection(e) {
    e.target.classList.toggle('selected');
    updateImageUploadSection();
}

function addCustomColor() {
    const colorInput = document.getElementById('customColor');
    const colorValue = colorInput.value.trim();
    
    if (!colorValue) return;
    
    const colorPicker = document.getElementById('colorPicker');
    const colorOption = document.createElement('div');
    colorOption.className = 'color-option selected';
    colorOption.dataset.color = colorValue.toLowerCase();
    colorOption.style.background = '#95a5a6';
    colorOption.textContent = colorValue.charAt(0).toUpperCase();
    colorOption.onclick = toggleColorSelection;
    
    colorPicker.appendChild(colorOption);
    colorInput.value = '';
    updateImageUploadSection();
}

function addTalla() {
    const tallaInput = document.getElementById('tallaInput');
    const tallaValue = tallaInput.value.trim();
    
    if (!tallaValue) return;
    
    const tallaValues = document.getElementById('tallaValues');
    const tallaDiv = document.createElement('div');
    tallaDiv.className = 'attribute-value';
    tallaDiv.innerHTML = `
        <span>${tallaValue}</span>
        <button type="button" class="remove-attr-btn" onclick="this.parentElement.remove(); updateImageUploadSection();">×</button>
    `;
    
    tallaValues.appendChild(tallaDiv);
    tallaInput.value = '';
    updateImageUploadSection();
}

function addModelo() {
    const modeloInput = document.getElementById('modeloInput');
    const modeloValue = modeloInput.value.trim();
    
    if (!modeloValue) return;
    
    const modeloValues = document.getElementById('modeloValues');
    const modeloDiv = document.createElement('div');
    modeloDiv.className = 'attribute-value';
    modeloDiv.innerHTML = `
        <span>${modeloValue}</span>
        <button type="button" class="remove-attr-btn" onclick="this.parentElement.remove(); updateImageUploadSection();">×</button>
    `;
    
    modeloValues.appendChild(modeloDiv);
    modeloInput.value = '';
    updateImageUploadSection();
}

function updateImageUploadSection() {
    const uploadSection = document.getElementById('attributeImageUpload');
    uploadSection.innerHTML = '';
    
    // Get selected attributes
    const selectedColors = Array.from(document.querySelectorAll('#selectedColors .attribute-value')).map(el => {
    const colorName = el.querySelector('.color-name');
        return colorName ? {
            type: 'color',
            value: colorName.textContent, // ← SIN cleanNameForPath aquí
            display: colorName.textContent
        } : null;
    }).filter(item => item !== null);
    
    const selectedTallas = Array.from(document.querySelectorAll('#tallaValues .attribute-value')).map(el => ({
        type: 'talla',
        value: el.querySelector('span').textContent
    }));
    
    const selectedModelos = Array.from(document.querySelectorAll('#modeloValues .attribute-value')).map(el => ({
        type: 'modelo',
        value: el.querySelector('span').textContent
    }));
    
    const allAttributes = [...selectedColors, ...selectedTallas, ...selectedModelos];
    
    if (allAttributes.length === 0) {
        uploadSection.innerHTML = '<p style="color: #666;">Selecciona al menos un atributo para subir imágenes</p>';
        return;
    }
    
    allAttributes.forEach(attr => {
        const attrDiv = document.createElement('div');
        attrDiv.className = 'form-group';
        attrDiv.innerHTML = `
            <label class="form-label">Imágenes para ${attr.type}: ${attr.value}</label>
            <input type="file" class="form-input" multiple accept="image/*" 
                   data-attr-type="${attr.type}" data-attr-value="${attr.value}"
                   onchange="previewAttributeImages(this)">
            <div class="image-preview" data-attr="${attr.type}-${attr.value}"></div>
        `;
        uploadSection.appendChild(attrDiv);
    });
}

function previewAttributeImages(input) {
    const preview = document.querySelector(`[data-attr="${input.dataset.attrType}-${input.dataset.attrValue}"]`);
    preview.innerHTML = '';
    
    Array.from(input.files).forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const imgDiv = document.createElement('div');
            imgDiv.className = 'image-preview-item';
            imgDiv.innerHTML = `
                <img src="${e.target.result}" alt="Preview">
                <button type="button" class="remove-image-btn" onclick="removePreviewImage(this)">×</button>
            `;
            preview.appendChild(imgDiv);
        };
        reader.readAsDataURL(file);
    });
}

function removePreviewImage(btn) {
    btn.parentElement.remove();
}

async function saveProduct() {
    const name = document.getElementById('productName').value.trim();
    const price = parseFloat(document.getElementById('productPrice').value);
    const item = document.getElementById('productItem').value.trim();
    
    if (!name || isNaN(price)) {
        showMessage('Por favor completa nombre y precio del producto', 'error');
        return;
    }
    
    // Guardar color actual si existe (para productos variables)
    if (productType === 'variable' && currentPrimaryAttribute) {
        saveCurrentPrimaryAttribute();
    }
    
    showLoading(true);
    
    try {
        let productData;
        
        if (productType === 'simple') {
            const selectedColors = Array.from(document.querySelectorAll('#selectedColors .attribute-value')).map(el => {
                const colorName = el.querySelector('.color-name');
                return colorName ? colorName.textContent : null;
            }).filter(item => item !== null);
            
            const selectedTallas = Array.from(document.querySelectorAll('#tallaValues .attribute-value span')).map(el => el.textContent);
            const selectedModelos = Array.from(document.querySelectorAll('#modeloValues .attribute-value')).map(el => el.querySelector('span').textContent);
            
            productData = {
                ...currentProductData,
                name: name,
                price: price,
                item: item,
                type: 'simple',  // Tipo de producto
                visual_type: currentProductData.visual_type || currentProductData.type,  // ← PRESERVAR tipo visual
                attributes: {
                    colors: selectedColors,
                    tallas: selectedTallas,
                    modelos: selectedModelos
                }
            };
            
            await uploadProductImages(`product_${productData.id}`, selectedColors, selectedTallas, selectedModelos);
            
        } else {
            // LÓGICA PARA PRODUCTOS VARIABLES
            if (Object.keys(variableProductData).length === 0) {
                showMessage('Debes crear al menos una variante para productos variables', 'error');
                return;
            }
            
            productData = {
                ...currentProductData,
                name: name,
                price: price,
                item: item,
                type: 'variable',  // Tipo de producto
                visual_type: currentProductData.visual_type || currentProductData.type,  // ← PRESERVAR tipo visual
                variants: variableProductData,
                attributes: {
                    colors: Object.keys(variableProductData),
                    variable_data: variableProductData
                }
            };
            
            await uploadVariableProductImages(`product_${productData.id}`, variableProductData);
        }
        
        hotspots.push(productData);
        
        const pageContainer = document.querySelector(`[data-page="${productData.page}"]`);
        if (pageContainer) {
            createHotspotElement(pageContainer, productData);
        }
        
        showMessage('Producto guardado exitosamente', 'success');
        closeModal('productModal');
        markUnsavedChanges();
        
    } catch (error) {
        showMessage(`Error al guardar producto: ${error.message}`, 'error');
    } finally {
        showLoading(false);
    }
}

async function uploadProductImages(productId, colors, tallas, modelos) {
    const allAttributes = [
        ...colors.map(c => ({type: 'color', value: c})),
        ...tallas.map(t => ({type: 'talla', value: t})),
        ...modelos.map(m => ({type: 'modelo', value: m}))
    ];
    
    for (const attr of allAttributes) {
        const fileInput = document.querySelector(`input[data-attr-type="${attr.type}"][data-attr-value="${attr.value}"]`);
        if (fileInput && fileInput.files.length > 0) {
            const formData = new FormData();
            Array.from(fileInput.files).forEach(file => {
                formData.append('images', file);
            });
            formData.append('product_id', productId);
            formData.append('attribute_type', attr.type);
            formData.append('attribute_value', attr.value);
            
            const response = await fetch('/upload_product_images', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                throw new Error(`Error subiendo imágenes para ${attr.type}: ${attr.value}`);
            }
        }
    }
}

// HOTSPOT RENDERING
function renderAllHotspots() {
    document.querySelectorAll('.hotspot-point, .hotspot-button').forEach(h => h.remove());
    
    // Esperar un momento para asegurar que las imágenes estén cargadas
    setTimeout(() => {
        hotspots.forEach(hotspotData => {
            const pageContainer = document.querySelector(`[data-page="${hotspotData.page}"]`);
            if (pageContainer) {
                createHotspotElement(pageContainer, hotspotData);
            }
        });
        
        // Debugging opcional
        setTimeout(debugHotspotPositioning, 1000);
    }, 300);
}

function createHotspotElement(container, hotspotData) {
    const hotspot = document.createElement('div');
    
    // CORRECCIÓN: Usar visual_type si existe, sino usar type
    const visualType = hotspotData.visual_type || hotspotData.type;
    hotspot.className = visualType === 'point' ? 'hotspot-point' : 'hotspot-button';
    
    // Buscar la imagen dentro del contenedor
    const pageImage = container.querySelector('.catalog-page');
    if (!pageImage) {
        console.error('No se encontró la imagen en el contenedor');
        return;
    }
    
    // Esperar a que la imagen esté completamente cargada
    function positionHotspot() {
        const imageRect = pageImage.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        
        if (imageRect.width === 0 || containerRect.width === 0) {
            setTimeout(positionHotspot, 100);
            return;
        }
        
        const imageOffsetX = imageRect.left - containerRect.left;
        const imageOffsetY = imageRect.top - containerRect.top;
        
        const hotspotX = imageOffsetX + (imageRect.width * hotspotData.x_percent / 100);
        const hotspotY = imageOffsetY + (imageRect.height * hotspotData.y_percent / 100);
        
        const containerXPercent = (hotspotX / containerRect.width) * 100;
        const containerYPercent = (hotspotY / containerRect.height) * 100;
        
        hotspot.style.position = 'absolute';
        hotspot.style.left = `${containerXPercent}%`;
        hotspot.style.top = `${containerYPercent}%`;
        hotspot.style.transform = 'translate(-50%, -50%)';
        hotspot.style.zIndex = '10';
    }
    
    hotspot.setAttribute('data-id', hotspotData.id);
    
    // CORRECCIÓN: Usar visual_type para el contenido también
    if (visualType === 'point') {
        hotspot.innerHTML = '+';
    } else {
        hotspot.innerHTML = 'VER PRODUCTO';
    }
    
    hotspot.title = `${hotspotData.name} - S/ ${hotspotData.price}`;
    
    hotspot.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        if (confirm(`¿Eliminar "${hotspotData.name}"?`)) {
            hotspots = hotspots.filter(h => h.id !== hotspotData.id);
            hotspot.remove();
            showMessage(`Producto "${hotspotData.name}" eliminado`, 'success');
        }
    });
    
    container.style.position = 'relative';
    container.appendChild(hotspot);
    
    if (pageImage.complete && pageImage.naturalHeight !== 0) {
        positionHotspot();
    } else {
        pageImage.onload = positionHotspot;
        pageImage.onerror = () => console.error('Error cargando imagen');
    }
}

// Agregar esta función para debugging TEMPORAL
function debugHotspotPositioning() {
    console.log('=== DEBUG HOTSPOT POSITIONING ===');
    
    hotspots.forEach(hotspotData => {
        const container = document.querySelector(`[data-page="${hotspotData.page}"]`);
        const image = container?.querySelector('.catalog-page');
        const hotspotElement = document.querySelector(`[data-id="${hotspotData.id}"]`);
        
        if (container && image && hotspotElement) {
            const containerRect = container.getBoundingClientRect();
            const imageRect = image.getBoundingClientRect();
            const hotspotRect = hotspotElement.getBoundingClientRect();
            
            console.log(`Hotspot ${hotspotData.id}:`, {
                savedPosition: { x: hotspotData.x_percent, y: hotspotData.y_percent },
                containerSize: { width: containerRect.width, height: containerRect.height },
                imageSize: { width: imageRect.width, height: imageRect.height },
                imageOffset: { 
                    x: imageRect.left - containerRect.left, 
                    y: imageRect.top - containerRect.top 
                },
                hotspotPosition: {
                    x: hotspotRect.left - containerRect.left,
                    y: hotspotRect.top - containerRect.top
                }
            });
        }
    });
}

// Llamar después de renderizar hotspots
// debugHotspotPositioning();


async function saveHotspots() {
    if (hotspots.length === 0) {
        showMessage('No hay productos para guardar', 'error');
        return;
    }
    
    try {
        const response = await fetch('/save_hotspots', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(hotspots)
        });
        
        if (response.ok) {
            showMessage(`${hotspots.length} producto(s) guardado(s) exitosamente`, 'success');
        } else {
            throw new Error('Error al guardar');
        }
    } catch (error) {
        showMessage('Error al guardar productos', 'error');
    }
}

// POPUP MANAGEMENT
function configurePopup(pageNumber) {
    // Prevenir cualquier propagación de eventos
    if (event) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
    }
    
    // Cerrar CUALQUIER otro modal que esté abierto
    document.querySelectorAll('.modal').forEach(modal => {
        if (modal.id !== 'popupModal') {
            modal.style.display = 'none';
        }
    });
    
    const modal = document.getElementById('popupModal');
    if (!modal) {
        console.error('Modal de popup no encontrado');
        return;
    }
    
    // Configurar datos del popup
    currentPageForPopup = pageNumber;
    document.getElementById('popupPageNumber').value = pageNumber;
    
    // Limpiar formulario si existe
    const form = document.getElementById('popupForm');
    if (form) form.reset();
    
    // Restablecer valor después del reset
    document.getElementById('popupPageNumber').value = pageNumber;
    document.getElementById('popupImagePreview').innerHTML = '';
    
    // Aplicar estilos correctos con z-index alto
    modal.style.display = 'block';
    modal.style.position = 'fixed';
    modal.style.zIndex = '999999';
    modal.style.left = '0';
    modal.style.top = '0';
    modal.style.width = '100vw';
    modal.style.height = '100vh';
    modal.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
    modal.style.visibility = 'visible';
    modal.style.opacity = '1';
    
    // Asegurar que esté en el body
    if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
    }
}

function previewPopupImage(e) {
    const preview = document.getElementById('popupImagePreview');
    preview.innerHTML = '';
    
    if (e.target.files[0]) {
        const reader = new FileReader();
        reader.onload = function(event) {
            const imgDiv = document.createElement('div');
            imgDiv.className = 'image-preview-item';
            imgDiv.innerHTML = `
                <img src="${event.target.result}" alt="Popup Preview">
                <button type="button" class="remove-image-btn" onclick="removePreviewImage(this); document.getElementById('popupImageInput').value = '';">×</button>
            `;
            preview.appendChild(imgDiv);
        };
        reader.readAsDataURL(e.target.files[0]);
    }
}

// Reemplaza la función savePopup() por esta versión simplificada:
async function savePopup() {
    const name = document.getElementById('popupName').value.trim();
    const price = parseFloat(document.getElementById('popupPrice').value);
    const item = document.getElementById('popupItem').value.trim();
    const imageFile = document.getElementById('popupImageInput').files[0];
    
    if (!name || isNaN(price) || !imageFile) {
        showMessage('Por favor completa todos los campos y selecciona una imagen', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        // Upload popup image
        const formData = new FormData();
        formData.append('image', imageFile);
        formData.append('page_number', currentPageForPopup);
        formData.append('popup_name', name);
        
        const uploadResponse = await fetch('/upload_popup_image', {
            method: 'POST',
            body: formData
        });
        
        if (!uploadResponse.ok) {
            throw new Error('Error al subir imagen del popup');
        }
        
        const uploadData = await uploadResponse.json();
        
        // Extraer file_id del path
        const fileName = uploadData.path.split('/').pop();
        const fileId = fileName.split('_').pop().replace('.jpg', '');
        
        // Crear estructura para el JSON dedicado
        const popupData = {
            id: Date.now(),
            name: name,
            price: price,
            item: item,
            image_path: uploadData.path,
            page: currentPageForPopup,
            file_id: fileId,
            created_at: new Date().toISOString()
        };
        
        // SOLO guardar en popup.json
        await savePopupToJson(popupData);
        
        // ELIMINAR ESTAS LÍNEAS:
        // if (!catalogConfig.popups) {
        //     catalogConfig.popups = {};
        // }
        // 
        // if (!catalogConfig.popups[currentPageForPopup]) {
        //     catalogConfig.popups[currentPageForPopup] = [];
        // }
        // 
        // catalogConfig.popups[currentPageForPopup].push(popupData);
        // await saveCatalogConfig();
        
        showMessage('Popup configurado exitosamente', 'success');
        closeModal('popupModal');
        
    } catch (error) {
        showMessage(`Error al configurar popup: ${error.message}`, 'error');
    } finally {
        showLoading(false);
    }
}

// Función para guardar en popup.json
async function savePopupToJson(popupData) {
    try {
        // Obtener popups existentes
        const response = await fetch('/get_popups_json');
        let existingPopups = [];
        
        if (response.ok) {
            const data = await response.json();
            existingPopups = data.popups || [];
        }
        
        // Agregar nuevo popup
        existingPopups.push(popupData);
        
        // Guardar actualizado
        const saveResponse = await fetch('/save_popups_json', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json' 
            },
            body: JSON.stringify({
                popups: existingPopups
            })
        });
        
        if (!saveResponse.ok) {
            throw new Error('Error al guardar popup.json');
        }
        
    } catch (error) {
        console.error('Error al guardar en popup.json:', error);
        throw error;
    }
}

// Función para cargar popups del JSON al inicializar
async function loadPopupsFromJson() {
    try {
        const response = await fetch('/get_popups_json');
        if (response.ok) {
            const data = await response.json();
            return data.popups || [];
        }
    } catch (error) {
        console.log('No hay popups.json existente');
    }
    return [];
}



// DISCOUNT CODES
function addDiscountCode() {
    // Prevenir cualquier propagación de eventos
    if (event) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
    }
    
    // Cerrar CUALQUIER otro modal que esté abierto
    document.querySelectorAll('.modal').forEach(modal => {
        if (modal.id !== 'discountModal') {
            modal.style.display = 'none';
        }
    });
    
    const modal = document.getElementById('discountModal');
    if (!modal) {
        console.error('Modal no encontrado');
        return;
    }
    
    // Limpiar formulario si existe
    const form = document.getElementById('discountForm');
    if (form) form.reset();
    
    // Aplicar estilos correctos (SIN el fondo rojo)
    modal.style.display = 'block';
    modal.style.position = 'fixed';
    modal.style.zIndex = '999999';
    modal.style.left = '0';
    modal.style.top = '0';
    modal.style.width = '100vw';
    modal.style.height = '100vh';
    modal.style.backgroundColor = 'rgba(0, 0, 0, 0.7)'; // NEGRO normal, no rojo
    modal.style.visibility = 'visible';
    modal.style.opacity = '1';
    
    // Asegurar que esté en el body
    if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
    }
}

async function uploadVariableProductImages(productId, variantsData) {
    for (const colorName of Object.keys(variantsData)) {
        // Buscar archivo en memoria
        const imageData = variableImageData[colorName];
        
        if (imageData && imageData.file) {
            const formData = new FormData();
            formData.append('images', imageData.file);
            formData.append('product_id', productId);
            formData.append('color_name', colorName);
            formData.append('is_variable', 'true');
            
            try {
                const response = await fetch('/upload_variable_product_images', {
                    method: 'POST',
                    body: formData
                });
                
                if (!response.ok) {
                    const errorText = await response.text();
                    console.warn(`Error subiendo imagen para ${colorName}: ${errorText}`);
                } else {
                    const result = await response.json();
                    console.log(`Imagen subida para ${colorName}:`, result);
                }
            } catch (error) {
                console.error(`Error en upload para ${colorName}:`, error);
            }
        } else {
            console.warn(`No se encontró imagen para el color: ${colorName}`);
        }
    }
}

async function saveDiscountCode() {
    const code = document.getElementById('discountCode').value.trim().toUpperCase();
    const type = document.getElementById('discountType').value;
    const value = parseFloat(document.getElementById('discountValue').value);
    
    if (!code || isNaN(value) || value <= 0) {
        showMessage('Por favor completa todos los campos con valores válidos', 'error');
        return;
    }
    
    // Verificar si el código ya existe
    if (catalogConfig.discount_codes && catalogConfig.discount_codes.some(d => d.code === code)) {
        showMessage('Este código ya existe', 'error');
        return;
    }
    
    if (!catalogConfig.discount_codes) {
        catalogConfig.discount_codes = [];
    }
    
    catalogConfig.discount_codes.push({
        code: code,
        type: type,
        value: value
    });
    
    try {
        await saveCatalogConfig();
        updateConfigUI();
        showMessage('Código de descuento creado exitosamente', 'success');
        closeModal('discountModal');
    } catch (error) {
        showMessage('Error al guardar el código de descuento', 'error');
        console.error(error);
    }
}

async function saveDeliveryConfig() {
    const cost = parseFloat(document.getElementById('deliveryCost').value);
    
    if (isNaN(cost) || cost < 0) {
        showMessage('Por favor ingresa un costo válido', 'error');
        return;
    }
    
    catalogConfig.delivery_cost = cost;
    await saveCatalogConfig();
    
    showMessage('Costo de delivery actualizado', 'success');
}

async function saveCatalogConfig() {
    try {
        const response = await fetch('/save_cupon_delivery', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json' 
            },
            body: JSON.stringify(catalogConfig)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error del servidor: ${errorText}`);
        }
        
        const result = await response.json();
        console.log('Configuración guardada:', result);
        
    } catch (error) {
        console.error('Error al guardar configuración:', error);
        throw error; // Re-lanzar el error para que lo maneje la función que llama
    }
}

function updateConfigUI() {
    // Update discount codes display
    const discountContainer = document.getElementById('discountCodes');
    discountContainer.innerHTML = '';
    
    if (catalogConfig.discount_codes && catalogConfig.discount_codes.length > 0) {
        catalogConfig.discount_codes.forEach((discount, index) => {
            const discountDiv = document.createElement('div');
            discountDiv.className = 'discount-code';
            discountDiv.innerHTML = `
                <div class="discount-code-info">
                    <strong>${discount.code}</strong> - 
                    ${discount.type === 'percentage' ? discount.value + '%' : 'S/ ' + discount.value}
                </div>
                <button class="remove-attr-btn" onclick="removeDiscountCode(${index})">×</button>
            `;
            discountContainer.appendChild(discountDiv);
        });
    } else {
        discountContainer.innerHTML = '<p style="color: #666;">No hay códigos de descuento configurados</p>';
    }
    
    // Update delivery cost
    document.getElementById('deliveryCost').value = catalogConfig.delivery_cost || 10;
}

function removeDiscountCode(index) {
    if (confirm('¿Eliminar este código de descuento?')) {
        catalogConfig.discount_codes.splice(index, 1);
        saveCatalogConfig();
        updateConfigUI();
        showMessage('Código eliminado', 'success');
    }
}

// CATALOG GENERATION
async function generateCatalog() {
    if (hotspots.length === 0) {
        showMessage('Necesitas agregar al menos un producto antes de generar el catálogo', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        // Save everything first
        await saveHotspots();
        await saveCatalogConfig();
        
        const response = await fetch('/generate_catalog');
        
        if (!response.ok) {
            throw new Error(await response.text());
        }
        
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }
        
        // Show preview
        document.getElementById('catalogPreview').style.display = 'block';
        document.getElementById('previewLink').href = data.catalog_url;
        
        // Setup download link
        if (data.download_url) {
            const downloadLink = document.getElementById('downloadLink');
            downloadLink.href = data.download_url;
            downloadLink.style.display = 'inline-block';
        }
        
        showMessage('¡Catálogo generado exitosamente! Ya puedes previsualizarlo y descargarlo.', 'success');
        
    } catch (error) {
        showMessage(`Error al generar catálogo: ${error.message}`, 'error');
    } finally {
        showLoading(false);
    }
}

// MODAL MANAGEMENT
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
    
    // Reset active hotspot mode when closing product modal
    if (modalId === 'productModal') {
        document.querySelectorAll('.control-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelectorAll('.catalog-page').forEach(img => {
            img.classList.remove('hotspot-mode');
            img.removeEventListener('click', handleImageClick);
        });
        activeHotspotMode = null;
        activeHotspotType = null;
    }
}

// Close modals when clicking outside
window.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.style.display = 'none';
    }
});

// UTILITY FUNCTIONS
function showLoading(show) {
    const loadingElement = document.getElementById('loadingMessage');
    if (loadingElement) {
        loadingElement.style.display = show ? 'block' : 'none';
    }
}

function showMessage(message, type = 'info') {
    // Remove existing messages
    document.querySelectorAll('.message').forEach(msg => msg.remove());
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    const container = document.querySelector('.container');
    if (container) {
        container.insertBefore(messageDiv, container.firstChild);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 5000);
    }
}

// KEYBOARD SHORTCUTS
document.addEventListener('keydown', function(e) {
    // ESC to close modals
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(modal => {
            if (modal.style.display === 'block') {
                modal.style.display = 'none';
            }
        });
    }
    
    // Ctrl+S to save hotspots
    if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        saveHotspots();
    }
    
    // Ctrl+G to generate catalog
    if (e.ctrlKey && e.key === 'g') {
        e.preventDefault();
        generateCatalog();
    }
});

// PREVENT DATA LOSS
let hasUnsavedChanges = false;

// Mark changes when adding hotspots
function markUnsavedChanges() {
    hasUnsavedChanges = true;
}

// Clear unsaved changes flag when saving
const originalSaveHotspots = saveHotspots;
saveHotspots = async function() {
    await originalSaveHotspots();
    hasUnsavedChanges = false;
};

window.addEventListener('beforeunload', function(e) {
    if (hasUnsavedChanges) {
        const message = 'Tienes cambios sin guardar. ¿Estás seguro de que quieres salir?';
        e.returnValue = message;
        return message;
    }
});

// ERROR HANDLING
window.addEventListener('error', function(e) {
    console.error('Error global:', e.error);
    showMessage('Ha ocurrido un error inesperado. Revisa la consola para más detalles.', 'error');
});

// RESPONSIVE HELPERS
function isMobile() {
    return window.innerWidth <= 768;
}

// Adjust modal size on mobile
function adjustModalForMobile() {
    const modals = document.querySelectorAll('.modal-content');
    modals.forEach(modal => {
        if (isMobile()) {
            modal.style.width = '98%';
            modal.style.margin = '1% auto';
        } else {
            modal.style.width = '95%';
            modal.style.margin = '2% auto';
            modal.style.maxWidth = '600px';
        }
    });
}

window.addEventListener('resize', adjustModalForMobile);

// TUTORIAL/HELP SYSTEM
function showTutorial() {
    const tutorial = [
        "¡Bienvenido al Portal de Desarrollo de Catálogos!",
        "1. Primero sube tu PDF en la pestaña 'Cargar PDF'",
        "2. Ve al 'Editor de Productos' para agregar hotspots",
        "3. Usa 'Hotspot Círculo' para productos normales",
        "4. Usa 'Botón Carrito' para botones llamativos",
        "5. Configura popups especiales por página",
        "6. En 'Configuración' agrega códigos de descuento",
        "7. Finalmente genera tu catálogo en 'Generar Catálogo'",
        "¡Ya tienes todo listo para crear catálogos profesionales!"
    ];
    
    let currentStep = 0;
    
    function showStep() {
        if (currentStep < tutorial.length) {
            showMessage(tutorial[currentStep], 'info');
            currentStep++;
            setTimeout(showStep, 3000);
        }
    }
    
    showStep();
}

// Add help button (optional)
function addHelpButton() {
    const helpBtn = document.createElement('button');
    helpBtn.innerHTML = '❓ Ayuda';
    helpBtn.style.position = 'fixed';
    helpBtn.style.bottom = '20px';
    helpBtn.style.right = '20px';
    helpBtn.style.background = '#17a2b8';
    helpBtn.style.color = 'white';
    helpBtn.style.border = 'none';
    helpBtn.style.padding = '10px 15px';
    helpBtn.style.borderRadius = '25px';
    helpBtn.style.cursor = 'pointer';
    helpBtn.style.zIndex = '1001';
    helpBtn.onclick = showTutorial;
    
    document.body.appendChild(helpBtn);
}

// Initialize help system
setTimeout(addHelpButton, 2000);

// AUTO-SAVE FUNCTIONALITY
let autoSaveInterval;

function startAutoSave() {
    autoSaveInterval = setInterval(async () => {
        if (hotspots.length > 0) {
            try {
                await fetch('/save_hotspots', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(hotspots)
                });
                console.log('Auto-guardado realizado');
            } catch (error) {
                console.error('Error en auto-guardado:', error);
            }
        }
    }, 30000); // Auto-save every 30 seconds
}

function stopAutoSave() {
    if (autoSaveInterval) {
        clearInterval(autoSaveInterval);
    }
}

// Start auto-save when hotspots exist
function checkAutoSave() {
    if (hotspots.length > 0 && !autoSaveInterval) {
        startAutoSave();
    } else if (hotspots.length === 0 && autoSaveInterval) {
        stopAutoSave();
    }
}

// DRAG AND DROP FOR HOTSPOTS (Advanced feature)
let draggedHotspot = null;

function makeDraggable(hotspotElement, hotspotData) {
    hotspotElement.draggable = true;
    
    hotspotElement.addEventListener('dragstart', (e) => {
        draggedHotspot = { element: hotspotElement, data: hotspotData };
        e.dataTransfer.effectAllowed = 'move';
    });
    
    hotspotElement.addEventListener('dragend', () => {
        draggedHotspot = null;
    });
}

function setupDropZone(pageImage) {
    pageImage.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    });
    
    pageImage.addEventListener('drop', (e) => {
        e.preventDefault();
        
        if (draggedHotspot) {
            const rect = e.target.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const xPercent = (x / rect.width) * 100;
            const yPercent = (y / rect.height) * 100;
            
            // Update hotspot position
            draggedHotspot.element.style.left = x + 'px';
            draggedHotspot.element.style.top = y + 'px';
            
            // Update data
            const hotspotIndex = hotspots.findIndex(h => h.id === draggedHotspot.data.id);
            if (hotspotIndex !== -1) {
                hotspots[hotspotIndex].x = x;
                hotspots[hotspotIndex].y = y;
                hotspots[hotspotIndex].x_percent = xPercent;
                hotspots[hotspotIndex].y_percent = yPercent;
                
                markUnsavedChanges();
                showMessage('Producto reposicionado - Recuerda guardar cambios', 'info');
            }
        }
    });
}

// STATISTICS DASHBOARD (Optional)
function showStats() {
    const totalProducts = hotspots.length;
    const productsByPage = {};
    const productsByType = { point: 0, button: 0 };
    
    hotspots.forEach(hotspot => {
        productsByPage[hotspot.page] = (productsByPage[hotspot.page] || 0) + 1;
        productsByType[hotspot.type]++;
    });
    
    const popupCount = Object.values(catalogConfig.popups || {}).reduce((sum, pagePopups) => sum + pagePopups.length, 0);
    const discountCount = (catalogConfig.discount_codes || []).length;
    
    console.log('📊 Estadísticas del Catálogo:');
    console.log(`- Total productos: ${totalProducts}`);
    console.log(`- Hotspots círculo: ${productsByType.point}`);
    console.log(`- Botones carrito: ${productsByType.button}`);
    console.log(`- Popups configurados: ${popupCount}`);
    console.log(`- Códigos de descuento: ${discountCount}`);
    console.log(`- Costo delivery: S/ ${catalogConfig.delivery_cost || 10}`);
}

// Add stats to console every time data changes
const originalPush = Array.prototype.push;
hotspots.push = function(...items) {
    originalPush.apply(this, items);
    checkAutoSave();
    markUnsavedChanges();
    setTimeout(showStats, 100);
};