let cart = [];
let currentProduct = null;
let currentQuantity = 1;
let deliveryConfig = { delivery_cost: 10 }; // Valor por defecto
let appliedDiscount = null; // Para guardar el descuento aplicado
let discountAmount = 0;     // Monto del descuento
let selectedDeliveryType = 'lima'; // Opciones: 'lima', 'provincia', 'recojo'
let totalPages = 0; // Se calculará dinámicamente
let currentlyLoadedPages = 0;
let isLoadingPages = false;
const PAGES_PER_BATCH = 10; // Cargar de 10 en 10
const TOTAL_PAGES = 95;
let pagePopups = {};
let sliderTouchStart = 0;
let sliderTouchEnd = 0;
let isSliderInteracting = false;

//console.log('Catálogo inicializado correctamente');

// Agregar después de las variables globales existentes
// const CLOUDINARY_CONFIG = {
//     cloudName: 'cloud-kael',
//     baseUrl: 'https://res.cloudinary.com/cloud-kael/image/upload/'
// };

// Función para construir URLs de Cloudinary
// function buildCloudinaryUrl(publicId, options = {}) {
//     // Si ya es una URL completa de Cloudinary, devolverla tal como está
//     if (publicId.includes('res.cloudinary.com')) {
//         return publicId;
//     }
    
//     // Remover /static/ del path si existe y extensión
//     const cleanPath = publicId.replace('/static/', '').replace(/\.(jpg|jpeg|png|webp)$/i, '');
    
//     // Opciones por defecto para optimización
//     const defaultOptions = {
//         f_auto: true,  // Formato automático (WebP cuando sea posible)
//         q_auto: true,  // Calidad automática
//         ...options
//     };
    
//     // Construir string de transformaciones
//     const transformations = Object.entries(defaultOptions)
//         .filter(([key, value]) => value === true || typeof value === 'string' || typeof value === 'number')
//         .map(([key, value]) => value === true ? key : `${key}_${value}`)
//         .join(',');
    
//     // IMPORTANTE: No agregar extensión, dejar que Cloudinary maneje el formato
//     return `${CLOUDINARY_CONFIG.baseUrl}${transformations ? transformations + '/' : ''}${cleanPath}`;
// }


// FUNCIÓN PARA ABRIR MODAL DE PRODUCTO
function openProductModal(hotspotData) {
    currentProduct = hotspotData;

    if (!currentProduct.selectedAttributes) {
        currentProduct.selectedAttributes = {};
    }

    // if (currentProduct.type === 'variable' && currentProduct.variants) {
    //     preloadVariantImages(currentProduct);
    // } 
    // else if (shouldCreateSliderForSimpleProduct(currentProduct)) {
    //     preloadSimpleProductImages(currentProduct);
    // }

    if (hotspotData.type === 'variable' && hotspotData.variants) {
        const firstVariantName = Object.keys(hotspotData.variants)[0];
        const firstVariant = hotspotData.variants[firstVariantName];

        if (firstVariantName && firstVariant) {
            const secondaryAttributeType = firstVariant.attributeType || 'talla';
            let primaryAttributeType;

            if (secondaryAttributeType === 'talla') {
                primaryAttributeType = 'color';
            } else if (secondaryAttributeType === 'modelo') {
                primaryAttributeType = 'color';
            } else {
                primaryAttributeType = /^[SMLX]+$|^\d+$/.test(firstVariantName) ? 'talla' : 'modelo';
            }

            currentProduct.selectedAttributes[primaryAttributeType] = firstVariantName;

            if (firstVariant.attributes && firstVariant.attributes.length > 0) {
                const firstSecondary = firstVariant.attributes[0];
                const firstSecondaryName = typeof firstSecondary === 'object' ? firstSecondary.name : firstSecondary;
                currentProduct.selectedAttributes[secondaryAttributeType] = firstSecondaryName;
            }
        }
    } else {
        if (hotspotData.attributes) {
            if (hotspotData.attributes.colors && hotspotData.attributes.colors.length > 0) {
                currentProduct.selectedAttributes['colors'] = hotspotData.attributes.colors[0];
            }
            if (hotspotData.attributes.tallas && hotspotData.attributes.tallas.length > 0) {
                currentProduct.selectedAttributes['tallas'] = hotspotData.attributes.tallas[0];
            }
            if (hotspotData.attributes.modelos && hotspotData.attributes.modelos.length > 0) {
                currentProduct.selectedAttributes['modelos'] = hotspotData.attributes.modelos[0];
            }
        }
    }

    document.getElementById('productTitle').textContent = hotspotData.name || 'Producto';
    const productHTML = generateProductHTML(hotspotData);
    document.getElementById('productDetails').innerHTML = productHTML;

    // Mostrar el modal
    document.getElementById('productModal').style.display = 'block';
    document.body.classList.add('modal-open');

    // IMPORTANTE: ejecutar después de mostrar el modal
    setTimeout(() => {
        attachSliderEventListeners();
    }, 50);

    checkIfScrollNeeded();
    currentQuantity = 1;

    setTimeout(() => {
        if (document.getElementById('productQuantity')) {
            document.getElementById('productQuantity').textContent = '1';
            if (currentProduct && currentProduct.price) {
                document.getElementById('productPrice').textContent = `S/ ${currentProduct.price.toFixed(2)}`;
            }
        }
    }, 50);
}


// NUEVA FUNCIÓN: Cambiar slide para productos simples
function goToSlideSimple(index) {
    if (!currentProduct || !currentProduct.simpleProductOptions) return;
    
    const options = currentProduct.simpleProductOptions;
    const optionTypes = currentProduct.simpleProductOptionTypes;
    
    if (index < 0 || index >= options.length) return;
    
    const optionValue = options[index];
    const optionType = optionTypes[index];
    currentProduct.currentVariantIndex = index;
    
    let imageUrl;
    if (currentProduct.preloadedImages && currentProduct.preloadedImages[optionValue]) {
        imageUrl = currentProduct.preloadedImages[optionValue];
    } else {
        const productId = currentProduct.product_id || `product_${currentProduct.id}`;
        const baseName = productId.includes('-')
            ? productId.split('-')[0]
            : productId.replace('product_', '').replace('product-', '');
        const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');
        
        let publicId;
        if (optionType === 'colors') {
            publicId = `${baseName}-color-${clean(optionValue)}`;
        } else if (optionType === 'tallas') {
            publicId = `${baseName}-talla-${clean(optionValue)}`;
        } else if (optionType === 'modelos') {
            publicId = `${baseName}-modelo-${clean(optionValue)}`;
        }
        
        // 🔴 COMENTAR CLOUDINARY:
        /*
        imageUrl = buildCloudinaryUrl(publicId, { w_800: true });
        */
        // ✅ VERSIÓN LOCAL:
        imageUrl = `/static/products/${productId}/${publicId}.jpg`;
    }
    
    const sliderImg = document.querySelector('#productSlider .product-image');
    if (sliderImg) {
        sliderImg.src = imageUrl;
    }
    
    document.querySelectorAll('.slider-dot').forEach((dot, i) => {
        if (i === index) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });
    
    if (optionType === 'colors') {
        document.querySelectorAll('.color-btn').forEach(btn => {
            btn.style.borderColor = '#ddd';
        });
        const selectedBtn = document.querySelector(`.color-btn[data-color="${optionValue}"]`);
        if (selectedBtn) {
            selectedBtn.style.borderColor = '#ff4444';
        }
    } else {
        document.querySelectorAll(`button[onclick*="selectAttribute('${optionType}',"]`).forEach(btn => {
            btn.style.borderColor = '#ddd';
            btn.style.background = 'white';
        });
        const selectedBtn = document.querySelector(`button[onclick="selectAttribute('${optionType}', '${optionValue}')"]`);
        if (selectedBtn) {
            selectedBtn.style.borderColor = '#ff4444';
            selectedBtn.style.background = '#fff5f5';
        }
    }
    
    if (!currentProduct.selectedAttributes) {
        currentProduct.selectedAttributes = {};
    }
    
    currentProduct.selectedAttributes[optionType] = optionValue;
    
    // Resetea al final
    sliderTouchStart = 0;
    sliderTouchEnd = 0;
}

function attachSliderEventListeners() {
    const slider = document.getElementById('productSlider');
    if (!slider) return;
    
    // Remueve listeners viejos
    slider.removeEventListener('touchstart', handleSliderTouchStart);
    slider.removeEventListener('touchmove', handleSliderTouchMove);
    slider.removeEventListener('touchend', handleSliderTouchEnd);
    
    // Añade nuevos listeners con event delegation
    slider.addEventListener('touchstart', handleSliderTouchStart, { passive: false });
    slider.addEventListener('touchmove', handleSliderTouchMove, { passive: false });
    slider.addEventListener('touchend', handleSliderTouchEnd, { passive: false });
}

// NUEVA FUNCIÓN: Actualizar botones de productos simples
function updateSimpleProductButtons(type, value) {
    // Remover selección previa del mismo tipo
    document.querySelectorAll(`button[onclick*="selectAttribute('${type}',"]`).forEach(btn => {
        btn.style.borderColor = '#ddd';
        btn.style.background = 'white';
    });
    
    // Seleccionar el nuevo
    const selectedButton = document.querySelector(`button[onclick="selectAttribute('${type}', '${value}')"]`);
    if (selectedButton) {
        selectedButton.style.borderColor = '#ff4444';
        if (type !== 'colors') {
            selectedButton.style.background = '#fff5f5';
        }
    }
}

// NUEVA FUNCIÓN: Encontrar índice de opción en el slider simple
function findSimpleProductOptionIndex(type, value) {
    if (!currentProduct.simpleProductOptions) return -1;
    
    const index = currentProduct.simpleProductOptions.indexOf(value);
    const typeAtIndex = currentProduct.simpleProductOptionTypes[index];
    
    // Verificar que el tipo coincida
    if (typeAtIndex === type) {
        return index;
    }
    return -1;
}
// NUEVA FUNCIÓN: Determinar si un producto simple debe tener slider
function shouldCreateSliderForSimpleProduct(product) {
    if (!product.attributes) return false;
    
    let totalImages = 0;
    
    if (product.attributes.colors) totalImages += product.attributes.colors.length;
    if (product.attributes.tallas) totalImages += product.attributes.tallas.length;
    if (product.attributes.modelos) totalImages += product.attributes.modelos.length;
    
    // Si tiene 2 o más imágenes diferentes, crear slider
    return totalImages >= 2;
}
// NUEVA FUNCIÓN: Precarga imágenes para productos simples
function preloadSimpleProductImages(product) {
    if (!product.attributes) return;
    
    const productId = product.product_id || `product_${product.id}`;
    const baseName = productId.includes('-')
        ? productId.split('-')[0]
        : productId.replace('product_', '').replace('product-', '');
    
    const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');
    
    if (!product.preloadedImages) {
        product.preloadedImages = {};
    }
    
    const allOptions = [];
    const optionTypes = [];
    
    if (product.attributes.colors) {
        product.attributes.colors.forEach(color => {
            allOptions.push(color);
            optionTypes.push('colors');
        });
    }
    if (product.attributes.tallas) {
        product.attributes.tallas.forEach(talla => {
            allOptions.push(talla);
            optionTypes.push('tallas');
        });
    }
    if (product.attributes.modelos) {
        product.attributes.modelos.forEach(modelo => {
            allOptions.push(modelo);
            optionTypes.push('modelos');
        });
    }
    
    if (allOptions.length > 10) {
        console.log(`⚠️ Producto simple tiene ${allOptions.length} opciones. No se precargarán.`);
        return;
    }
    
    allOptions.forEach((option, index) => {
        const type = optionTypes[index];
        let publicId;
        
        if (type === 'colors') {
            publicId = `${baseName}-color-${clean(option)}`;
        } else if (type === 'tallas') {
            publicId = `${baseName}-talla-${clean(option)}`;
        } else if (type === 'modelos') {
            publicId = `${baseName}-modelo-${clean(option)}`;
        }
        
        // 🔴 VERSIÓN LOCAL (comentar Cloudinary):
        /*
        const url = buildCloudinaryUrl(publicId, { w_800: true });
        */
        // ✅ VERSIÓN LOCAL:
        const url = `/static/products/${productId}/${publicId}.jpg`;
        
        product.preloadedImages[option] = url;
        
        const img = new Image();
        img.src = url;
    });
    
    product.simpleProductOptions = allOptions;
    product.simpleProductOptionTypes = optionTypes;
    product.currentVariantIndex = 0;
}

// 3. NUEVA FUNCIÓN: Precarga las imágenes
function preloadVariantImages(product) {
    if (!product.variants) return;
    
    const variantNames = Object.keys(product.variants);
    
    if (variantNames.length > 10) {
        console.log(`⚠️ Producto tiene ${variantNames.length} variantes. No se precargarán.`);
        return;
    }
    
    const productId = product.product_id || `product_${product.id}`;
    const baseName = productId.includes('-')
        ? productId.split('-')[0]
        : productId.replace('product_', '').replace('product-', '');
    
    const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');
    
    if (!product.preloadedImages) {
        product.preloadedImages = {};
    }
    
    variantNames.forEach(variantName => {
        const publicId = `${baseName}-variable-${clean(variantName)}`;
        
        // 🔴 VERSIÓN LOCAL (comentar Cloudinary):
        /*
        const url = buildCloudinaryUrl(publicId, { w_800: true });
        */
        // ✅ VERSIÓN LOCAL:
        const url = `/static/products/${productId}/${publicId}.jpg`;
        
        product.preloadedImages[variantName] = url;
        
        const img = new Image();
        img.src = url;
    });
    
    product.variantsList = variantNames;
    product.currentVariantIndex = 0;
}
// 4. MANEJADORES DE TOUCH - SOLO PARA EL SLIDER
function handleSliderTouchStart(e) {
    // Solo registra si es realmente un toque en el slider
    if (e.type === 'touchstart') {
        isSliderInteracting = true;
        sliderTouchStart = e.targetTouches[0].clientX;
        sliderTouchEnd = 0;
        e.stopPropagation();
        e.preventDefault();
    }
}

function handleSliderTouchMove(e) {
    if (isSliderInteracting && e.type === 'touchmove') {
        sliderTouchEnd = e.targetTouches[0].clientX;
        e.stopPropagation();
        e.preventDefault();
    }
}

function handleSliderTouchEnd(e) {
    if (!isSliderInteracting) return;
    
    // Resetea PRIMERO el flag
    isSliderInteracting = false;
    
    if (!sliderTouchStart || !sliderTouchEnd) {
        sliderTouchStart = 0;
        sliderTouchEnd = 0;
        return;
    }
    
    const distance = sliderTouchStart - sliderTouchEnd;
    const minSwipeDistance = 30;
    
    // Si el swipe no fue suficiente, cancela
    if (Math.abs(distance) < minSwipeDistance) {
        sliderTouchStart = 0;
        sliderTouchEnd = 0;
        e.stopPropagation();
        return;
    }
    
    const slider = document.getElementById('productSlider');
    if (!slider || !currentProduct) {
        sliderTouchStart = 0;
        sliderTouchEnd = 0;
        return;
    }
    
    let currentIndex = currentProduct.currentVariantIndex || 0;
    let maxIndex = 0;
    
    if (currentProduct.type === 'variable' && currentProduct.variants) {
        maxIndex = Object.keys(currentProduct.variants).length - 1;
    } else if (currentProduct.simpleProductOptions) {
        maxIndex = currentProduct.simpleProductOptions.length - 1;
    } else {
        sliderTouchStart = 0;
        sliderTouchEnd = 0;
        return;
    }
    
    if (distance > 0) {
        currentIndex = (currentIndex + 1) % (maxIndex + 1);
    } else {
        currentIndex = (currentIndex - 1 + maxIndex + 1) % (maxIndex + 1);
    }
    
    // Detén la propagación ANTES de cambiar slide
    e.stopPropagation();
    
    if (currentProduct.type === 'variable') {
        goToSlide(currentIndex);
    } else {
        goToSlideSimple(currentIndex);
    }
    
    // Resetea después
    sliderTouchStart = 0;
    sliderTouchEnd = 0;
}
// 5. FUNCIÓN PARA CAMBIAR AL SLIDE INDICADO (por dot o por swipe)
function goToSlide(index) {
    if (!currentProduct || !currentProduct.variants) return;
    
    const variantNames = Object.keys(currentProduct.variants);
    if (index < 0 || index >= variantNames.length) return;
    
    const variantName = variantNames[index];
    currentProduct.currentVariantIndex = index;
    
    let imageUrl;
    if (currentProduct.preloadedImages && currentProduct.preloadedImages[variantName]) {
        imageUrl = currentProduct.preloadedImages[variantName];
    } else {
        const productId = currentProduct.product_id || `product_${currentProduct.id}`;
        const baseName = productId.includes('-')
            ? productId.split('-')[0]
            : productId.replace('product_', '').replace('product-', '');
        const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');
        const publicId = `${baseName}-variable-${clean(variantName)}`;
        
        // 🔴 COMENTAR CLOUDINARY:
        /*
        imageUrl = buildCloudinaryUrl(publicId, { w_800: true });
        */
        // ✅ VERSIÓN LOCAL:
        imageUrl = `/static/products/${productId}/${publicId}.jpg`;
    }
    
    const sliderImg = document.querySelector('#productSlider .product-image');
    if (sliderImg) {
        sliderImg.src = imageUrl;
    }
    
    document.querySelectorAll('.slider-dot').forEach((dot, i) => {
        if (i === index) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });
    
    const colorNames = ['rojo', 'azul', 'verde', 'amarillo', 'blanco', 'negro', 'rosa', 'morado', 'naranja', 'gris', 'celeste', 'turquesa', 'marron', 'beige', 'crema', 'melón', 'melon', 'acero', 'coral', 'plateado', 'plomo', 'palo rosa', 'verde agua', 'verde menta'];
    const isColor = colorNames.some(color => variantName.toLowerCase().includes(color.toLowerCase()));
    const isSize = /^[SMLX]+$|^\d+$/.test(variantName);
    
    let attrType;
    if (isColor) attrType = 'color';
    else if (isSize) attrType = 'talla';
    else attrType = 'modelo';
    
    selectVariableMain(variantName, attrType);
    
    // Resetea al final
    sliderTouchStart = 0;
    sliderTouchEnd = 0;
}
function checkIfScrollNeeded() {
    const modalContent = document.querySelector('#productModal .modal-content');
    const viewportHeight = window.innerHeight;
    
    if (modalContent && viewportHeight <= 850) {
        modalContent.classList.remove('needs-scroll');
        
        const calculateScroll = () => {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    const modalHeight = modalContent.offsetHeight;
                    
                    if (modalHeight > viewportHeight * 0.8) {
                        modalContent.classList.add('needs-scroll');
                    } else {
                        modalContent.classList.remove('needs-scroll');
                    }
                });
            });
        };
        
        // Cálculo inicial
        calculateScroll();
        
        // Recalcular cuando la imagen termine de cargar
        const productImage = modalContent.querySelector('.product-image');
        if (productImage) {
            // Si la imagen ya está cargada
            if (productImage.complete) {
                setTimeout(calculateScroll, 50);
            } else {
                productImage.addEventListener('load', calculateScroll, { once: true });
                productImage.addEventListener('error', calculateScroll, { once: true });
            }
        }
    }
}

function getColorHex(colorName) {
    const colorMap = {
        'rojo': '#ff4444',
        'rojo oscuro': '#8b0000',
        'granate': '#800000',
        'carmesí': '#dc143c',

        'azul': '#4444ff',
        'azul marino': '#000080',
        'azul cielo': '#87ceeb',
        'azul claro': '#add8e6',

        'verde': '#44ff44',
        'verde oscuro': '#006400',
        'verde lima': '#32cd32',
        'verde oliva': '#808000',
        'verde agua': '#20b2aa',
        'verde menta': '#98ff98',

        'amarillo': '#ffff44',
        'amarillo mostaza': '#ffdb58',
        'dorado': '#ffd700',

        'morado': '#800080',
        'violeta': '#8a2be2',
        'lila': '#c8a2c8',

        'naranja': '#ff8844',
        'naranja oscuro': '#ff4500',

        'rosa': '#ff88cc',
        'rosado': '#ffb6c1',
        'fucsia': '#ff00ff',
        'magenta': '#ff00ff',
        'pink': '#ffc0cb',
        'palo rosa': '#dea5a4',

        'negro': '#000000',
        'blanco': '#ffffff',
        'gris': '#888888',
        'gris claro': '#d3d3d3',
        'plateado': '#c0c0c0',
        'plomo': '#808080',

        'celeste': '#44ffff',
        'turquesa': '#40e0d0',
        'turqueza': '#40e0d0',
        'cian': '#00ffff',
        'aguamarina': '#7fffd4',

        'marron': '#8b4513',
        'café': '#6f4e37',
        'beige': '#f5f5dc',
        'crema': '#fffdd0',

        'melón': '#febaad',
        'melon': '#febaad',
        'acero': '#4682b4', 
        'coral': '#ff7f50' 
    };
    
    const normalizedColor = colorName.toLowerCase().trim();
    return colorMap[normalizedColor] || '#666666';
}

function generateProductHTML(product) {
    const productId = product.product_id || `product_${product.id}`;
    const baseName = productId.includes('-')
        ? productId.split('-')[0]
        : productId.replace('product_', '').replace('product-', '');

    let publicId = 'assets/no-image';
    const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');

    if (product.type === 'variable' && product.variants) {
        const firstColorName = Object.keys(product.variants)[0];
        if (firstColorName) {
            publicId = `${baseName}-variable-${clean(firstColorName)}`;
        }
    } else {
        if (product.attributes) {
            if (product.attributes.colors && product.attributes.colors.length > 0) {
                const firstColor = clean(product.attributes.colors[0]);
                publicId = `${baseName}-color-${firstColor}`;
            } else if (product.attributes.tallas && product.attributes.tallas.length > 0) {
                const firstTalla = clean(product.attributes.tallas[0]);
                publicId = `${baseName}-talla-${firstTalla}`;
            } else if (product.attributes.modelos && product.attributes.modelos.length > 0) {
                const firstModelo = clean(product.attributes.modelos[0]);
                publicId = `${baseName}-modelo-${firstModelo}`;
            }
        }
    }

    // 🔴 COMENTAR ESTAS 2 LÍNEAS DE CLOUDINARY:
    /*
    const cloudinaryUrl = buildCloudinaryUrl(publicId, { w_800: true });
    const fallbackUrl = '/static/assets/no-image.png';
    */
    
    // ✅ AGREGAR ESTAS 2 LÍNEAS PARA LOCAL:
    const localImagePath = `/static/products/${productId}/${publicId}.jpg`;
    const fallbackUrl = '/static/assets/no-image.png';

    // GENERAR SLIDER
    let sliderHTML = '';
    
    // Para productos variables
    if (product.type === 'variable' && product.variants) {
        const variantNames = Object.keys(product.variants);
        
        if (variantNames.length > 1) {
            sliderHTML = `
                <div class="product-slider-container">
                    <div class="product-slider" 
                         id="productSlider"
                         onTouchStart="handleSliderTouchStart(event)"
                         onTouchMove="handleSliderTouchMove(event)"
                         onTouchEnd="handleSliderTouchEnd(event)">
                        
                        <!-- 🔴 AQUÍ ESTÁ EL CAMBIO EN EL HTML: -->
                        <img src="${localImagePath}" 
                             class="product-image" 
                             onerror="this.onerror=null; this.src='${fallbackUrl}'; if(this.src === '${fallbackUrl}') { this.style.display='none'; this.nextElementSibling.style.display='flex'; }" 
                             alt="${product.name || 'Producto'}">
                    </div>
                    
                    <div class="slider-dots">
                        ${variantNames.map((_, index) => `
                            <button class="slider-dot ${index === 0 ? 'active' : ''}" 
                                    data-index="${index}"
                                    onclick="goToSlide(${index})"
                                    title="Opción ${index + 1}"></button>
                        `).join('')}
                    </div>
                </div>
            `;
        }
    }
    // Para productos simples con múltiples opciones
    else if (shouldCreateSliderForSimpleProduct(product)) {
        const allOptions = product.simpleProductOptions || [];
        
        if (allOptions.length > 1) {
            sliderHTML = `
                <div class="product-slider-container">
                    <div class="product-slider" 
                         id="productSlider"
                         onTouchStart="handleSliderTouchStart(event)"
                         onTouchMove="handleSliderTouchMove(event)"
                         onTouchEnd="handleSliderTouchEnd(event)">
                        
                        <!-- 🔴 AQUÍ TAMBIÉN CAMBIAS cloudinaryUrl por localImagePath: -->
                        <img src="${localImagePath}" 
                             class="product-image" 
                             onerror="this.onerror=null; this.src='${fallbackUrl}'; if(this.src === '${fallbackUrl}') { this.style.display='none'; this.nextElementSibling.style.display='flex'; }" 
                             alt="${product.name || 'Producto'}">
                    </div>
                    
                    <div class="slider-dots">
                        ${allOptions.map((_, index) => `
                            <button class="slider-dot ${index === 0 ? 'active' : ''}" 
                                    data-index="${index}"
                                    onclick="goToSlideSimple(${index})"
                                    title="Opción ${index + 1}"></button>
                        `).join('')}
                    </div>
                </div>
            `;
        }
    }

    // Si no hay slider, mostrar imagen normal
    const imageHTML = sliderHTML || `
        <!-- 🔴 Y AQUÍ TAMBIÉN: -->
        <img src="${localImagePath}" 
             class="product-image" 
             onerror="this.onerror=null; this.src='${fallbackUrl}'; if(this.src === '${fallbackUrl}') { this.style.display='none'; this.nextElementSibling.style.display='flex'; }" 
             alt="${product.name || 'Producto'}">
        <div style="width: 100%; height: 200px; background: #f8f9fa; display: none; align-items: center; justify-content: center; border-radius: 8px; margin-bottom: 15px;">
            <span style="color: #666;">Imagen no disponible</span>
        </div>
    `;

    // Resto del HTML igual (sin cambios en esta parte)
    return `
        <div class="product-modal-container">
            ${imageHTML}
            
            <div class="product-info">
                <h3>${product.name || 'Producto sin nombre'}</h3>
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 15px;">
                    <div class="product-price" id="productPrice">S/ ${(product.price || 0).toFixed(2)}</div>
                    <div class="quantity-controls" style="display: flex; align-items: center; gap: 8px; background: #f8f9fa; border: 2px solid #ff4444; border-radius: 25px; padding: 4px;">
                        <button onclick="changeQuantity(-1)" style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #ff4444, #e53935); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 16px; box-shadow: 0 2px 4px rgba(255,68,68,0.3); transition: all 0.2s ease;">−</button>
                        <span id="productQuantity" style="font-weight: bold; min-width: 30px; text-align: center; color: #333; font-size: 16px;">1</span>
                        <button onclick="changeQuantity(1)" style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #ff4444, #e53935); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 16px; box-shadow: 0 2px 4px rgba(255,68,68,0.3); transition: all 0.2s ease;">+</button>
                    </div>
                </div>
                <div class="product-description">${product.item || 'Sin descripción'}</div>
                
                ${generateAttributesHTML(product)}
                
                <button class="add-to-cart-btn" onclick="addToCart()" style="margin-top: 15px; margin-bottom: 10px;">
                    Agregar al Carrito
                </button>
            </div>
        </div>
    `;
}

// FUNCIÓN CORREGIDA para generateAttributesHTML
function generateAttributesHTML(product) {
    let attributesHTML = '';

    // PRODUCTOS VARIABLES
    if (product.type === 'variable' && product.variants) {
        const variants = product.variants;
        const variantNames = Object.keys(variants);

        if (variantNames.length > 0) {
            // 🔥 CORRECCIÓN CRÍTICA: Usar la variante seleccionada, no la primera
            let selectedVariantName = null;
            
            // Buscar qué variante está seleccionada actualmente
            if (product.selectedAttributes) {
                Object.keys(product.selectedAttributes).forEach(attrType => {
                    const attrValue = product.selectedAttributes[attrType];
                    if (variants[attrValue]) {
                        selectedVariantName = attrValue;
                    }
                });
            }
            
            // Si no hay selección, usar la primera como fallback
            if (!selectedVariantName) {
                selectedVariantName = variantNames[0];
            }

            // 🔥 USAR LA VARIANTE CORRECTA
            const currentVariant = variants[selectedVariantName];
            const secondaryAttributeType = currentVariant.attributeType || 'talla';

            // Determinar el atributo principal analizando los nombres de variantes
            let mainAttributeType, mainAttributeLabel;

            const colorNames = [
                'rojo', 'azul', 'verde', 'amarillo', 'blanco', 'negro', 'rosa',
                'morado', 'naranja', 'gris', 'celeste', 'turquesa', 'marron',
                'beige', 'crema', 'melón', 'melon', 'acero', 'coral', 'plateado',
                'plomo', 'palo rosa', 'verde agua', 'verde menta'
            ];

            const isColor = colorNames.some(color =>
                selectedVariantName.toLowerCase().includes(color.toLowerCase())
            );
            const isSize = /^[SMLX]+$|^\d+$/.test(selectedVariantName);

            if (isColor) {
                mainAttributeType = 'color';
                mainAttributeLabel = 'Color';
            } else if (isSize) {
                mainAttributeType = 'talla';
                mainAttributeLabel = 'Talla';
            } else {
                mainAttributeType = 'modelo';
                mainAttributeLabel = 'Modelo';
            }

            // Botones del atributo principal
            attributesHTML += `
                <div style="margin-bottom: 15px;">
                    <label style="font-weight: 600; margin-bottom: 8px; display: block;">${mainAttributeLabel}:</label>
                    <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                        ${variantNames.map((variantName) => {
                            const variant = variants[variantName];
                            // 🔥 CORRECCIÓN: Comparar con la selección actual
                            const isSelected = variantName === selectedVariantName;

                            if (mainAttributeType === 'color') {
                                const colorHex = variant.color || getColorHex(variantName);
                                return `<button type="button" 
                                    class="variable-main-btn" 
                                    data-variant="${variantName}"
                                    data-attribute-type="${mainAttributeType}"
                                    style="padding: 8px 12px; border: 2px solid ${isSelected ? '#ff4444' : '#ddd'}; border-radius: 25px; background: white; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all 0.2s ease;"
                                    onclick="selectVariableMain('${variantName}', '${mainAttributeType}')">
                                    <div style="width: 16px; height: 16px; border-radius: 50%; background-color: ${colorHex}; border: 1px solid #ddd;"></div>
                                    <span>${variantName}</span>
                                </button>`;
                            } else {
                                return `<button type="button" 
                                    class="variable-main-btn" 
                                    data-variant="${variantName}"
                                    data-attribute-type="${mainAttributeType}"
                                    style="padding: 6px 12px; border: 2px solid ${isSelected ? '#ff4444' : '#ddd'}; border-radius: 20px; background: ${isSelected ? '#fff5f5' : 'white'}; cursor: pointer;"
                                    onclick="selectVariableMain('${variantName}', '${mainAttributeType}')">${variantName}</button>`;
                            }
                        }).join('')}
                    </div>
                </div>
            `;

            // 🔥 CORRECCIÓN: Usar currentVariant (la seleccionada) en lugar de firstVariant
            if (currentVariant.attributes && currentVariant.attributes.length > 0) {
                const secondaryLabel = 
                    secondaryAttributeType === 'talla' ? 'Talla' :
                    secondaryAttributeType === 'modelo' ? 'Modelo' : 'Color';

                // Determinar cuál atributo secundario está seleccionado
                let selectedSecondaryAttribute = null;
                if (product.selectedAttributes && product.selectedAttributes[secondaryAttributeType]) {
                    selectedSecondaryAttribute = product.selectedAttributes[secondaryAttributeType];
                } else if (currentVariant.attributes.length > 0) {
                    // Si no hay selección, usar el primero
                    const firstAttr = currentVariant.attributes[0];
                    selectedSecondaryAttribute = typeof firstAttr === 'object' ? firstAttr.name : firstAttr;
                }

                attributesHTML += `
                    <div style="margin-bottom: 15px;" id="secondaryAttributeSection">
                        <label style="font-weight: 600; margin-bottom: 8px; display: block;">${secondaryLabel}:</label>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px;" id="secondaryAttributeButtons">
                            ${currentVariant.attributes.map((attr) => {
                                const attrName = typeof attr === 'object' ? attr.name : attr;
                                const isSelected = attrName === selectedSecondaryAttribute;

                                if (secondaryAttributeType === 'color') {
                                    const attrObj = typeof attr === 'object' ? attr : { name: attr, value: getColorHex(attr) };
                                    const colorHex = attrObj.value || getColorHex(attrObj.name);
                                    return `<button type="button" 
                                        class="variable-secondary-btn" 
                                        data-attribute="${attrName}"
                                        style="padding: 8px 12px; border: 2px solid ${isSelected ? '#ff4444' : '#ddd'}; border-radius: 25px; background: white; cursor: pointer; display: flex; align-items: center; gap: 6px;"
                                        onclick="selectVariableSecondary('${attrName}')">
                                        <div style="width: 16px; height: 16px; border-radius: 50%; background-color: ${colorHex}; border: 1px solid #ddd;"></div>
                                        <span>${attrName}</span>
                                    </button>`;
                                } else {
                                    return `<button type="button" 
                                        class="variable-secondary-btn" 
                                        data-attribute="${attrName}"
                                        style="padding: 6px 12px; border: 2px solid ${isSelected ? '#ff4444' : '#ddd'}; border-radius: 20px; background: ${isSelected ? '#fff5f5' : 'white'}; cursor: pointer;"
                                        onclick="selectVariableSecondary('${attrName}')">${attrName}</button>`;
                                }
                            }).join('')}
                        </div>
                    </div>
                `;
            }
        }
    } else {
        // PRODUCTOS SIMPLES (sin cambios)
        if (product.attributes) {
            // Colores
            if (product.attributes.colors && product.attributes.colors.length > 0) {
                attributesHTML += `
                    <div style="margin-bottom: 15px;">
                        <label style="font-weight: 600; margin-bottom: 8px; display: block;">Color:</label>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                            ${product.attributes.colors.map((color, index) => {
                                const colorHex = getColorHex(color);
                                const isSelected = index === 0;
                                return `<button type="button" class="color-btn" data-color="${color}"
                                    style="padding: 8px 12px; border: 2px solid ${isSelected ? '#ff4444' : '#ddd'}; border-radius: 25px; background: white; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all 0.2s ease;"
                                    onclick="selectColorAttribute('${color}')">
                                    <div style="width: 16px; height: 16px; border-radius: 50%; background-color: ${colorHex}; border: 1px solid #ddd;"></div>
                                    <span>${color}</span>
                                </button>`;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            // Tallas
            if (product.attributes.tallas && product.attributes.tallas.length > 0) {
                attributesHTML += `
                    <div style="margin-bottom: 15px;">
                        <label style="font-weight: 600; margin-bottom: 8px; display: block;">Tallas:</label>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                            ${product.attributes.tallas.map((talla, index) => 
                                `<button type="button" style="padding: 6px 12px; border: 2px solid ${index === 0 ? '#ff4444' : '#ddd'}; border-radius: 20px; background: ${index === 0 ? '#fff5f5' : 'white'}; cursor: pointer;" onclick="selectAttribute('tallas', '${talla}')">${talla}</button>`
                            ).join('')}
                        </div>
                    </div>
                `;
            }

            // Modelos
            if (product.attributes.modelos && product.attributes.modelos.length > 0) {
                attributesHTML += `
                    <div style="margin-bottom: 15px;">
                        <label style="font-weight: 600; margin-bottom: 8px; display: block;">Modelos:</label>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                            ${product.attributes.modelos.map((modelo, index) => 
                                `<button type="button" style="padding: 6px 12px; border: 2px solid ${index === 0 ? '#ff4444' : '#ddd'}; border-radius: 20px; background: ${index === 0 ? '#fff5f5' : 'white'}; cursor: pointer;" onclick="selectAttribute('modelos', '${modelo}')">${modelo}</button>`
                            ).join('')}
                        </div>
                    </div>
                `;
            }
        }
    }

    return attributesHTML;
}

// NUEVA función genérica para manejar cualquier atributo principal
function selectVariableMain(variantName, attributeType) {
    // Actualizar UI de botones principales
    document.querySelectorAll('.variable-main-btn').forEach(btn => {
        btn.style.borderColor = '#ddd';
        if (attributeType !== 'color') {
            btn.style.background = 'white';
        }
    });
    const selectedBtn = document.querySelector(`.variable-main-btn[data-variant="${variantName}"]`);
    if (selectedBtn) {
        selectedBtn.style.borderColor = '#ff4444';
        if (attributeType !== 'color') {
            selectedBtn.style.background = '#fff5f5';
        }
    }
    
    // CORREGIDO: Guardar selección con el tipo correcto determinado dinámicamente
    currentProduct.selectedAttributes[attributeType] = variantName;
    
    // Actualizar imagen
    // Actualizar imagen
        const productId = currentProduct.product_id || `product_${currentProduct.id}`;
        const baseName = productId.includes('-')
            ? productId.split('-')[0] 
            : productId.replace('product_', '').replace('product-', '');
        const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');
        const publicId = `${baseName}-variable-${clean(variantName)}`;

        const localImagePath = `/static/products/${productId}/${publicId}.jpg`;
        document.querySelector('.product-image').src = localImagePath;
        // const cloudinaryUrl = buildCloudinaryUrl(publicId, { w_800: true });
        // document.querySelector('.product-image').src = cloudinaryUrl;
            
    // Actualizar atributos secundarios disponibles
    const variant = currentProduct.variants[variantName];
    if (variant && variant.attributes) {
        const secondaryAttributeType = variant.attributeType || 'talla';
        
        // Preseleccionar primer atributo secundario
        const firstSecondary = variant.attributes[0];
        const firstSecondaryName = typeof firstSecondary === 'object' ? firstSecondary.name : firstSecondary;
        currentProduct.selectedAttributes[secondaryAttributeType] = firstSecondaryName;
        
        // Actualizar botones secundarios
        const buttonsContainer = document.getElementById('secondaryAttributeButtons');
        buttonsContainer.innerHTML = variant.attributes.map((attr, index) => {
            const attrName = typeof attr === 'object' ? attr.name : attr;
            
            if (secondaryAttributeType === 'color') {
                const attrObj = typeof attr === 'object' ? attr : { name: attr, value: getColorHex(attr) };
                const colorHex = attrObj.value || getColorHex(attrObj.name);
                return `<button type="button" 
                    class="variable-secondary-btn" 
                    data-attribute="${attrName}"
                    style="padding: 8px 12px; border: 2px solid ${index === 0 ? '#ff4444' : '#ddd'}; border-radius: 25px; background: white; cursor: pointer; display: flex; align-items: center; gap: 6px;"
                    onclick="selectVariableSecondary('${attrName}')">
                    <div style="width: 16px; height: 16px; border-radius: 50%; background-color: ${colorHex}; border: 1px solid #ddd;"></div>
                    <span>${attrName}</span>
                </button>`;
            } else {
                return `<button type="button" 
                    class="variable-secondary-btn" 
                    data-attribute="${attrName}"
                    style="padding: 6px 12px; border: 2px solid ${index === 0 ? '#ff4444' : '#ddd'}; border-radius: 20px; background: ${index === 0 ? '#fff5f5' : 'white'}; cursor: pointer;"
                    onclick="selectVariableSecondary('${attrName}')">${attrName}</button>`;
            }
        }).join('');
    }
}

function selectVariableSecondary(attribute) {
    // Actualizar UI
    document.querySelectorAll('.variable-secondary-btn').forEach(btn => {
        btn.style.borderColor = '#ddd';
        btn.style.background = 'white';
    });
    
    const selectedBtn = document.querySelector(`.variable-secondary-btn[data-attribute="${attribute}"]`);
    if (selectedBtn) {
        selectedBtn.style.borderColor = '#ff4444';
        selectedBtn.style.background = '#fff5f5';
    }
    
    // CORREGIDO: Encontrar cuál es el atributo principal seleccionado
    let selectedPrimaryValue = null;
    let primaryAttributeType = null;
    
    // Buscar en selectedAttributes cuál no es color/talla/modelo del secundario
    const selectedAttrs = currentProduct.selectedAttributes || {};
    
    // Determinar los tipos de atributos
    Object.keys(selectedAttrs).forEach(key => {
        if (['color', 'talla', 'modelo'].includes(key)) {
            const variantExists = currentProduct.variants[selectedAttrs[key]];
            if (variantExists) {
                selectedPrimaryValue = selectedAttrs[key];
                primaryAttributeType = key;
            }
        }
    });
    
    if (selectedPrimaryValue && currentProduct.variants[selectedPrimaryValue]) {
        const variant = currentProduct.variants[selectedPrimaryValue];
        const secondaryAttributeType = variant.attributeType || 'talla';
        currentProduct.selectedAttributes[secondaryAttributeType] = attribute;
    }
}

function selectColorAttribute(color) {
    // Remover selección previa de colores
    document.querySelectorAll('.color-btn').forEach(btn => {
        btn.style.borderColor = '#ddd';
    });
    
    // Encontrar el botón correcto basado en el color
    const selectedButton = document.querySelector(`.color-btn[data-color="${color}"]`);
    if (selectedButton) {
        selectedButton.style.borderColor = '#ff4444';
    }
    
    // Guardar selección
    if (!currentProduct.selectedAttributes) {
        currentProduct.selectedAttributes = {};
    }
    currentProduct.selectedAttributes['colors'] = color;
    
    // Cambiar imagen
    updateProductImage('colors', color);
    
    // 🔴 NUEVO: Sincronizar con slider si existe
    if (currentProduct.simpleProductOptions) {
        const optionIndex = currentProduct.simpleProductOptions.indexOf(color);
        if (optionIndex !== -1 && currentProduct.simpleProductOptionTypes[optionIndex] === 'colors') {
            goToSlideSimple(optionIndex);
        }
    }
}

function selectAttribute(type, value) {
    // Remover selección previa del mismo tipo
    if (type === 'colors') {
        document.querySelectorAll(`button[onclick*="selectAttribute('${type}',"]`).forEach(btn => {
            btn.style.borderColor = '#ddd';
        });
    } else {
        document.querySelectorAll(`button[onclick*="selectAttribute('${type}',"]`).forEach(btn => {
            btn.style.borderColor = '#ddd';
            btn.style.background = 'white';
        });
    }
    
    // Seleccionar nuevo
    event.target.style.borderColor = '#ff4444';
    if (type !== 'colors') {
        event.target.style.background = '#fff5f5';
    }
    
    // Guardar selección
    if (!currentProduct.selectedAttributes) {
        currentProduct.selectedAttributes = {};
    }
    currentProduct.selectedAttributes[type] = value;
    
    // Cambiar imagen
    updateProductImage(type, value);
    
    // 🔴 NUEVO: Sincronizar con slider si existe (para Talla y Modelo también)
    if (currentProduct.simpleProductOptions) {
        const optionIndex = currentProduct.simpleProductOptions.indexOf(value);
        if (optionIndex !== -1 && currentProduct.simpleProductOptionTypes[optionIndex] === type) {
            goToSlideSimple(optionIndex);
        }
    }
}

function updateProductImage(type, value) {
    const productId = currentProduct.product_id || `product_${currentProduct.id}`;
    const baseName = productId.includes('-')
        ? productId.split('-')[0]
        : productId.replace('product_', '').replace('product-', '');
    const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');

    let publicId;
    
    if (currentProduct.type === 'variable') {
        publicId = `${baseName}-variable-${clean(value)}`;
    } else {
        if (type === 'colors') {
            publicId = `${baseName}-color-${clean(value)}`;
        } else if (type === 'tallas') {
            publicId = `${baseName}-talla-${clean(value)}`;
        } else if (type === 'modelos') {
            publicId = `${baseName}-modelo-${clean(value)}`;
        }
    }
    
    if (publicId) {
        const productImage = document.querySelector('.product-image');
        if (productImage) {
            const fallbackUrl = '/static/assets/no-image.png';
            
            // 🔴 COMENTAR CLOUDINARY:
            /*
            const cloudinaryUrl = buildCloudinaryUrl(publicId, { w_800: true });
            productImage.src = cloudinaryUrl;
            productImage.onerror = function() {
                this.onerror = null;
                this.src = fallbackUrl;
                if (this.src === fallbackUrl) {
                    this.style.display = 'none';
                    if (this.nextElementSibling) {
                        this.nextElementSibling.style.display = 'flex';
                    }
                }
            };
            */
            
            // ✅ AGREGAR VERSIÓN LOCAL:
            const localImagePath = `/static/products/${productId}/${publicId}.jpg`;
            productImage.src = localImagePath;
            productImage.onerror = function() {
                this.onerror = null;
                this.src = fallbackUrl;
                if (this.src === fallbackUrl) {
                    this.style.display = 'none';
                    if (this.nextElementSibling) {
                        this.nextElementSibling.style.display = 'flex';
                    }
                }
            };
        }
    }
}
// FUNCIONES DE POPUP
let shownPopups = new Set();

// Reemplaza tu función checkAndShowPagePopup por esta versión optimizada:
function checkAndShowPagePopup(pageNumber, popupData) {
    // ✅ VALIDACIÓN: Verificar que popupData existe
    if (!popupData) {
        // 🔕 SOLO mostrar mensaje la primera vez por página
        const warningKey = `warning_page_${pageNumber}`;
        if (!shownPopups.has(warningKey)) {
          //  console.log(`⚠️ No hay datos de popup para la página ${pageNumber}`);
            shownPopups.add(warningKey); // Marcar para no volver a mostrar
        }
        return;
    }
    
    const popupKey = `page_${pageNumber}_popup_${popupData.id}`;
    
    if (!shownPopups.has(popupKey)) {
       // console.log(`🎊 Mostrando popup para página ${pageNumber}:`, popupData.name);
        showPopup(popupData);
        shownPopups.add(popupKey);
    }
    // console.log(`⏭️ Popup de página ${pageNumber} ya fue mostrado`);
}
function showPopup(popupData) {
    const popupContent = document.getElementById('popupContent');
    const popupTitle = document.getElementById('popupTitle');
    
    if (!popupContent || !popupTitle) {
        return;
    }
    
    popupTitle.textContent = popupData.name || 'Oferta Especial';
    
    const imagePath = popupData.imagePath || '/static/assets/no-image.png';
    
    const popupHTML = `
        <div class="popup-info">
            <img src="${imagePath}" class="popup-image" 
                 onerror="this.style.display='none';" 
                 alt="${popupData.name}">
            
            <div class="popup-details">
                ${popupData.price && popupData.price > 0 ? `
                    <div class="popup-price">S/ ${popupData.price.toFixed(2)}</div>
                ` : `
                    <div class="popup-free">¡GRATIS!</div>
                `}
                
                ${popupData.item ? `
                    <div class="popup-description">${popupData.item}</div>
                ` : ''}
                
                <div class="popup-actions">
                    <button class="popup-add-btn" onclick="addPopupToCart(${JSON.stringify(popupData).replace(/"/g, '&quot;')})">
                        ${popupData.price && popupData.price > 0 ? 'Agregar al Carrito' : 'Obtener Gratis'}
                    </button>
                    
                    <button class="popup-close-btn" onclick="closeModal('popupModal')">
                        Ahora no
                    </button>
                </div>
            </div>
        </div>
    `;
    
    popupContent.innerHTML = popupHTML;
    
    // Mostrar modal
    const modal = document.getElementById('popupModal');
    if (modal) {
        modal.style.display = 'block';
        document.body.classList.add('modal-open');
    }
}

function addPopupToCart(popupData) {
    // FIX 2: No mostrar controles de cantidad para productos gratuitos
    const isFreeBenefitProduct = !popupData.price || popupData.price === 0;
    
    // Para productos gratuitos, usar productKey que evite duplicados
    const productKey = isFreeBenefitProduct 
        ? `popup_free_${popupData.id}_${popupData.name}` 
        : `popup_${popupData.id}`;

    // Verificar si ya existe este producto gratuito en el carrito
    const existingItemIndex = cart.findIndex(item => item.productKey === productKey);
    
    if (existingItemIndex !== -1 && isFreeBenefitProduct) {
        // Si es un producto gratuito que ya existe, no hacer nada o mostrar mensaje
        console.log('Producto gratuito ya está en el carrito');
        closeModal('popupModal');
        return;
    }
    
    if (existingItemIndex !== -1 && !isFreeBenefitProduct) {
        // Si es un producto con precio y ya existe, aumentar cantidad
        cart[existingItemIndex].quantity += 1;
        cart[existingItemIndex].total = cart[existingItemIndex].quantity * cart[existingItemIndex].price;
    } else {
        // Agregar nuevo producto
        const cartItem = {
            id: Date.now(),
            productKey: productKey,
            name: popupData.name,
            price: popupData.price || 0,
            item: popupData.item || '',
            quantity: 1, // Siempre 1 para productos gratuitos
            total: popupData.price || 0,
            selectedAttributes: null,
            currentImageSrc: popupData.image_path,
            isPopup: true,
            isFreeItem: isFreeBenefitProduct // Marcar si es gratuito
        };
        
        cart.push(cartItem);
    }
    
    updateCartFooter();
    closeModal('popupModal');
    showAddToCartAnimation();
}


let lastScrollY = 0;
let currentVisiblePage = 1;


// MODIFICAR la función detectVisiblePage existente para que trabaje con páginas cargadas dinámicamente
async function detectVisiblePage() {
    // Si aún no se han cargado los popups, cargarlos
    if (Object.keys(pagePopups).length === 0) {
        const popupsData = await scanRealPopups();
        pagePopups = popupsData;
    }
    
    const pages = document.querySelectorAll('[data-page]');
    if (pages.length === 0) {
        return;
    }
    
    const scrollY = window.scrollY;
    const windowHeight = window.innerHeight;
    
    const sortedPages = Array.from(pages).map(page => {
        const pageNumber = parseInt(page.getAttribute('data-page'));
        return { element: page, pageNumber };
    }).sort((a, b) => a.pageNumber - b.pageNumber);
    
    sortedPages.forEach(({ element: page, pageNumber }) => {
        const rect = page.getBoundingClientRect();
        
        if (rect.top < windowHeight * 0.7 && rect.bottom > windowHeight * 0.3) {
            if (pageNumber !== currentVisiblePage) {
                currentVisiblePage = pageNumber;
                
                // ✅ MOSTRAR POPUP SI EXISTE PARA ESTA PÁGINA
                const popupData = pagePopups[pageNumber];
                if (popupData && popupData.length > 0) {
                    // Mostrar el primer popup de la página
                    checkAndShowPagePopup(pageNumber, popupData[0]);
                }
            }
        }
    });
}

async function detectTotalPages() {
    totalPages = TOTAL_PAGES;
    return totalPages;
}

// NUEVA FUNCIÓN: Cargar un batch de páginas
async function loadPageBatch(startPage, endPage) {
    if (isLoadingPages) return;
    
    isLoadingPages = true;
    
    const container = document.querySelector('.catalog-container');
    
    for (let pageNum = startPage; pageNum <= endPage && pageNum <= totalPages; pageNum++) {
        // Verificar si la página ya existe
        if (document.querySelector(`[data-page="${pageNum}"]`)) {
            continue;
        }
        
        // Crear elemento de página
        const pageElement = document.createElement('div');
        pageElement.className = 'page-wrapper';
        pageElement.setAttribute('data-page', pageNum);
        pageElement.style.cssText = `
            position: relative;
            width: 100%;
            margin-bottom: 20px;
            aspect-ratio: 3/4;
        `;
        
        const img = document.createElement('img');
        img.src = `/static/images/page_${pageNum}.jpg`;
        img.className = 'catalog-image';
        img.alt = `Página ${pageNum}`;

        // CRÍTICO: Optimizaciones según si es la primera imagen (LCP)
        if (pageNum === 1) {
            // Primera imagen: sin lazy loading, alta prioridad
            img.style.cssText = `
                width: 100%;
                height: auto;
                display: block;
                aspect-ratio: 3/4;
            `;
            img.setAttribute('fetchpriority', 'high');
            img.width = 1241;  
            img.height = 1593; 
        } else {
            // Resto de imágenes: con lazy loading
            img.style.cssText = `
                width: 100%;
                height: auto;
                display: block;
                aspect-ratio: 3/4;
            `;
            img.loading = 'lazy';
            img.width = 1241;  
            img.height = 1593; 
        }
        
        // Agregar imagen ANTES de hotspots
        pageElement.appendChild(img);
        
        // Filtrar y crear hotspots
        const pageHotspots = hotspots.filter(h => {
            const hotspotPage = h.page;
            return hotspotPage == pageNum || hotspotPage === pageNum.toString();
        });
        
        // Crear hotspots con el sistema correcto
        pageHotspots.forEach(hotspot => {
            const hotspotElement = document.createElement('div');
            
            // Determinar tipo visual del hotspot
            const visualType = hotspot.visual_type || 'button';
            
            // Posicionamiento absoluto con transform para centrar
            const baseStyles = `
                position: absolute;
                left: ${hotspot.x_percent}%;
                top: ${hotspot.y_percent}%;
                transform: translate(-50%, -50%);
                cursor: pointer;
                z-index: 10;
                transition: all 0.2s ease;
                box-sizing: border-box;
                will-change: transform;
            `;
            
            if (visualType === 'point') {
                hotspotElement.className = 'hotspot-point';
                hotspotElement.style.cssText = baseStyles + `
                    width: 30px;
                    height: 30px;
                    background: #DB4091;
                    border-radius: 50%;
                    color: white;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-weight: bold;
                    font-size: 18px;
                    box-shadow: 0 2px 6px rgba(219, 64, 145, 0.4);
                    border: 2px solid white;
                `;
                hotspotElement.textContent = '+';
            } else {
                hotspotElement.className = 'hotspot-button';
                hotspotElement.style.cssText = baseStyles + `
                    background: #870936;
                    color: white;
                    border: none;
                    padding: 8px 12px;
                    border-radius: 0px;
                    font-size: 12px;
                    font-weight: bold;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
                    white-space: nowrap;
                    min-width: 120px;
                    text-align: center;
                `;
                hotspotElement.textContent = 'VER PRODUCTO';
            }
            
            // Crear una copia del hotspot para evitar problemas de referencia
            const hotspotData = JSON.parse(JSON.stringify(hotspot));
            
            // Agregar evento click con prevención de propagación
            hotspotElement.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                openProductModal(hotspotData);
            });
            
            // Efectos hover optimizados
            hotspotElement.addEventListener('mouseenter', function() {
                this.style.boxShadow = visualType === 'point' 
                    ? '0 4px 8px rgba(219, 64, 145, 0.6)' 
                    : '0 4px 8px rgba(0,0,0,0.3)';
            });
                        
            hotspotElement.addEventListener('mouseleave', function() {
                this.style.boxShadow = visualType === 'point' 
                    ? '0 2px 6px rgba(219, 64, 145, 0.4)' 
                    : '0 2px 4px rgba(0,0,0,0.2)';
            });
            
            pageElement.appendChild(hotspotElement);
        });
        
        container.appendChild(pageElement);
        currentlyLoadedPages = pageNum;
    }
    
    isLoadingPages = false;
}

// NUEVA FUNCIÓN: Inicializar lazy loading
async function initializeLazyLoading() {
 //   console.log('🚀 Inicializando lazy loading...');
    
    // Detectar total de páginas
    await detectTotalPages();
    
    // Cargar primeras 10 páginas
    await loadPageBatch(1, PAGES_PER_BATCH);
    
    // Configurar scroll listener
    setupScrollListener();
}

// NUEVA FUNCIÓN: Configurar listener de scroll
function setupScrollListener() {
    let ticking = false;
    
    function checkScroll() {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const windowHeight = window.innerHeight;
        const documentHeight = document.documentElement.scrollHeight;
        
        // Cargar más páginas cuando esté cerca del final (80% del scroll)
        if (scrollTop + windowHeight >= documentHeight * 0.8) {
            loadMorePages();
        }
        
        // Detectar página visible (funcionalidad existente)
        detectVisiblePage();
        
        ticking = false;
    }
    
    function onScroll() {
        if (!ticking) {
            requestAnimationFrame(checkScroll);
            ticking = true;
        }
    }
    
    window.addEventListener('scroll', onScroll);
}

// NUEVA FUNCIÓN: Cargar más páginas cuando sea necesario
async function loadMorePages() {
    if (currentlyLoadedPages >= totalPages || isLoadingPages) {
        return;
    }
    
    const nextStartPage = currentlyLoadedPages + 1;
    const nextEndPage = Math.min(currentlyLoadedPages + PAGES_PER_BATCH, totalPages);
    
    await loadPageBatch(nextStartPage, nextEndPage);
}

function addToCart() {
    if (!currentProduct) return;

    let attributesKey, productKey;
    
    if (currentProduct.type === 'variable') {
        // Para productos variables: usar TODOS los atributos seleccionados ordenados
        const sortedAttributes = {};
        if (currentProduct.selectedAttributes) {
            Object.keys(currentProduct.selectedAttributes)
                .sort() // Ordenar para consistencia
                .forEach(key => {
                    sortedAttributes[key] = currentProduct.selectedAttributes[key];
                });
        }
        attributesKey = JSON.stringify(sortedAttributes);
    } else {
        // Para productos simples
        attributesKey = currentProduct.selectedAttributes ? 
            JSON.stringify(currentProduct.selectedAttributes) : 'default';
    }
    const baseId = currentProduct.product_id || currentProduct.id || 'unknown';
    productKey = `${baseId}_${attributesKey}`;

    const existingItemIndex = cart.findIndex(item => item.productKey === productKey);

    if (existingItemIndex !== -1) {
        cart[existingItemIndex].quantity += currentQuantity;
        cart[existingItemIndex].total = cart[existingItemIndex].quantity * cart[existingItemIndex].price;
    } else {
        const currentImageSrc = document.querySelector('.product-image')?.src || '/static/assets/no-image.png';
        
        const cartItem = {
            id: Date.now(),
            productKey: productKey,
            ...currentProduct,
            quantity: currentQuantity,
            total: (currentProduct.price || 0) * currentQuantity,
            selectedAttributes: currentProduct.selectedAttributes ? {...currentProduct.selectedAttributes} : null,
            currentImageSrc: currentImageSrc
        };
        cart.push(cartItem);
    }
    
    updateCartFooter();
    closeModal('productModal');
    showAddToCartAnimation();
}
function changeQuantity(change) {
    currentQuantity = Math.max(1, currentQuantity + change);
    document.getElementById('productQuantity').textContent = currentQuantity;
    
    // Actualizar precio dinámicamente
    if (currentProduct && currentProduct.price) {
        const newPrice = currentProduct.price * currentQuantity;
        document.getElementById('productPrice').textContent = `S/ ${newPrice.toFixed(2)}`;
    }
}

function showAddToCartAnimation() {
    const footer = document.getElementById('cartFooter');
    footer.style.animation = 'bounce 0.6s ease';
    setTimeout(() => {
        footer.style.animation = '';
    }, 600);
}

function updateCartFooter() {
    const footer = document.getElementById('cartFooter');
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const total = cart.reduce((sum, item) => sum + item.total, 0);
    
    // ✅ RECALCULAR DESCUENTO SI HAY UNO APLICADO
    if (appliedDiscount) {
        const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
        
        if (appliedDiscount.type === 'fixed') {
            discountAmount = appliedDiscount.value;
        } else if (appliedDiscount.type === 'percentage') {
            discountAmount = (subtotal * appliedDiscount.value) / 100;
        }
    }
    
    if (totalItems > 0) {
        footer.classList.add('active');
        document.getElementById('cartFooterText').textContent = `${totalItems} producto${totalItems > 1 ? 's' : ''}`;
        document.getElementById('cartFooterTotal').textContent = `S/ ${total.toFixed(2)}`;
        
        document.body.style.paddingBottom = window.innerWidth <= 767 ? '90px' : '80px';
    } else {
        footer.classList.remove('active');
        document.body.style.paddingBottom = '0';
    }
}

function openCart() {
    if (cart.length === 0) {
        document.getElementById('cartContent').innerHTML = `
            <div class="empty-cart">
                <div class="empty-cart-icon">🛒</div>
                <div class="empty-cart-text">Tu carrito está vacío</div>
                <div class="empty-cart-subtext">Agrega productos para comenzar</div>
            </div>
        `;
    } else {
        let cartHTML = '';
        
        cart.forEach((item, index) => {
            // Generar texto de atributos según tipo de producto
            let attributesText = '';
            if (item.selectedAttributes) {
                if (item.type === 'variable') {
                    const selectedAttrs = item.selectedAttributes;
                    const attributeLabels = [];
                    
                    if (item.variants && selectedAttrs) {
                        let primaryAttribute = null;
                        let secondaryAttribute = null;
                        let primaryType = null;
                        let secondaryType = null;
                        
                        Object.entries(selectedAttrs).forEach(([key, value]) => {
                            if (item.variants[value]) {
                                primaryAttribute = value;
                                
                                const colorNames = ['rojo', 'azul', 'verde', 'amarillo', 'blanco', 'negro', 'rosa', 'morado', 'naranja', 'gris', 'celeste', 'turquesa', 'marron', 'beige', 'crema', 'melón', 'melon', 'acero', 'coral', 'plateado', 'plomo', 'palo rosa', 'verde agua', 'verde menta'];
                                const isColor = colorNames.some(color => value.toLowerCase().includes(color.toLowerCase()));
                                const isSize = /^[SMLX]+$|^\d+$/.test(value);
                                
                                if (isColor) primaryType = 'Color';
                                else if (isSize) primaryType = 'Talla';
                                else primaryType = 'Modelo';
                                
                                const variant = item.variants[value];
                                if (variant && variant.attributeType) {
                                    secondaryType = variant.attributeType === 'talla' ? 'Talla' : 
                                                   variant.attributeType === 'modelo' ? 'Modelo' : 'Color';
                                }
                            } else {
                                secondaryAttribute = value;
                            }
                        });
                        
                        if (primaryAttribute && primaryType) {
                            attributeLabels.push(`${primaryType}: ${primaryAttribute}`);
                        }
                        if (secondaryAttribute && secondaryType) {
                            attributeLabels.push(`${secondaryType}: ${secondaryAttribute}`);
                        }
                        
                        attributesText = attributeLabels.join(', ');
                    } else {
                        const entries = Object.entries(item.selectedAttributes);
                        attributesText = entries.map(([key, value]) => `${key}: ${value}`).join(', ');
                    }
                } else {
                    const attrs = Object.entries(item.selectedAttributes)
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(', ');
                    attributesText = attrs;
                }
            }

            // Determinar la URL de imagen
            let imageUrl;
            let fallbackUrl = '/static/assets/no-image.png';

            // SI ES POPUP, USAR LA RUTA QUE VIENE DEL JSON (image_path)
            if (item.isPopup) {
                // La imagen ya viene guardada en currentImageSrc desde addPopupToCart
                imageUrl = item.currentImageSrc || fallbackUrl;
            } else {
                // Para productos normales: usar Cloudinary
                const productId = item.product_id || `product_${item.id}`;
                const baseName = productId.includes('-')
                    ? productId.split('-')[0]
                    : productId.replace('product_', '').replace('product-', '');
                
                let publicId = 'assets/no-image';
                const clean = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, '_');

                if (item.type === 'variable' && item.selectedAttributes) {
                    let primaryValue = null;
                    Object.keys(item.selectedAttributes).forEach(key => {
                        if (item.variants && item.variants[item.selectedAttributes[key]]) {
                            primaryValue = item.selectedAttributes[key];
                        }
                    });
                    
                    if (primaryValue) {
                        publicId = `${baseName}-variable-${clean(primaryValue)}`;
                    }
                } else {
                    if (item.selectedAttributes) {
                        if (item.selectedAttributes.colors) {
                            publicId = `${baseName}-color-${clean(item.selectedAttributes.colors)}`;
                        } else if (item.selectedAttributes.tallas) {
                            publicId = `${baseName}-talla-${clean(item.selectedAttributes.tallas)}`;
                        } else if (item.selectedAttributes.modelos) {
                            publicId = `${baseName}-modelo-${clean(item.selectedAttributes.modelos)}`;
                        }
                    }
                }

                // imageUrl = buildCloudinaryUrl(publicId, { 
                //     w_300: true,
                //     q_auto: true,
                //     f_auto: true
                // });
                // ✅ AGREGAR ESTA LÍNEA PARA LOCAL:
                 imageUrl = `/static/products/${productId}/${publicId}.jpg`;
            }

            // Determinar si mostrar controles de cantidad
            const isFreeItem = item.isFreeItem || (!item.price || item.price === 0);
            const showQuantityControls = !isFreeItem;

            cartHTML += `
            <div class="cart-item">
                <img src="${imageUrl}" class="cart-item-image" 
                    onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" 
                    alt="${item.name}">
                
                <div style="width: 60px; height: 60px; background: #f0f0f0; display: none; align-items: center; justify-content: center; border-radius: 8px; font-size: 24px; color: #999; flex-shrink: 0;">
                    📦
                </div>
                
                <div class="cart-item-details">
                    <h4 class="cart-item-name">${item.name}</h4>
                    ${attributesText ? `<p class="cart-item-attributes">${attributesText}</p>` : ''}
                    ${isFreeItem ? `<p class="cart-item-free">¡GRATIS!</p>` : `<p class="cart-item-price">S/ ${item.total.toFixed(2)}</p>`}
                </div>
                
                <button class="cart-item-remove" onclick="removeFromCart(${index})" title="Eliminar">×</button>
                
                ${showQuantityControls ? `
                <div class="cart-item-actions">
                    <div class="cart-item-quantity">
                        <button class="cart-quantity-btn" onclick="updateCartQuantity(${index}, -1)">−</button>
                        <span class="cart-quantity-display">${item.quantity}</span>
                        <button class="cart-quantity-btn" onclick="updateCartQuantity(${index}, 1)">+</button>
                    </div>
                </div>
                ` : `
                <div class="cart-item-actions">
                    <div class="cart-item-quantity-fixed">
                        <span class="cart-quantity-display-fixed">1</span>
                    </div>
                </div>
                `}
            </div>
            `;
        });
        
        // Calcular precio de delivery según selección
        const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
        const total = subtotal - discountAmount;

       cartHTML += `
            <div class="discount-section">
                <input type="text" class="discount-input" placeholder="Código de descuento" id="discountCode" ${appliedDiscount ? 'disabled' : ''} value="${appliedDiscount ? appliedDiscount.code : ''}">
                <button class="discount-btn" onclick="${appliedDiscount ? 'cancelDiscount()' : 'applyDiscount()'}">
                    ${appliedDiscount ? 'Cancelar' : 'Aplicar'}
                </button>
            </div>
            
            <div class="delivery-selection">
                <div class="delivery-title">Lugar de Entrega:</div>
                <div class="delivery-options">
                    <div class="delivery-option ${selectedDeliveryType === 'lima' ? 'selected' : ''}" onclick="selectDeliveryType('lima')">
                        <div class="delivery-radio"></div>
                        <div class="delivery-info">
                            <div class="delivery-location">Lima</div>
                        </div>
                    </div>
                    <div class="delivery-option ${selectedDeliveryType === 'provincia' ? 'selected' : ''}" onclick="selectDeliveryType('provincia')">
                        <div class="delivery-radio"></div>
                        <div class="delivery-info">
                            <div class="delivery-location">Provincia</div>
                        </div>
                    </div>
                </div>
                <div class="delivery-options" style="justify-content: center; margin-top: 12px;">
                    <div class="delivery-option ${selectedDeliveryType === 'recojo' ? 'selected' : ''}" onclick="selectDeliveryType('recojo')" style="max-width: 200px;">
                        <div class="delivery-radio"></div>
                        <div class="delivery-info">
                            <div class="delivery-location">Recojo en Tienda</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="cart-summary">
                <div class="summary-row">
                    <span class="summary-label">Subtotal</span>
                    <span class="summary-value">S/ ${subtotal.toFixed(2)}</span>
                </div>
                <div class="summary-row">
                    <span class="summary-label">Delivery</span>
                    <span class="summary-value">${selectedDeliveryType === 'lima' ? 'Lima' : selectedDeliveryType === 'provincia' ? 'Provincia' : 'Recojo en Tienda'}</span>
                </div>
                ${appliedDiscount ? `
                    <div class="summary-row discount-row">
                        <span class="summary-label">Descuento (${appliedDiscount.code})</span>
                        <span class="summary-value">-S/ ${discountAmount.toFixed(2)}</span>
                    </div>
                ` : ''}
                <div class="summary-row">
                    <span class="summary-label">Total</span>
                    <span class="summary-value summary-total">S/ ${total.toFixed(2)}</span>
                </div>
            </div>
        `;

        document.getElementById('cartContent').innerHTML = cartHTML;

        document.querySelector('.cart-modal-footer').innerHTML = `
            <button class="checkout-button" onclick="sendWhatsApp()">
                Enviar Pedido S/ ${total.toFixed(2)}
            </button>
        `;
    }
    
    document.getElementById('cartModal').style.display = 'block';
    document.body.classList.add('modal-open');
}

function updateCartQuantity(index, change) {
    if (cart[index]) {
        const item = cart[index];
        const isFreeItem = item.isFreeItem || (!item.price || item.price === 0);
        
        // No permitir cambios de cantidad en productos gratuitos
        if (isFreeItem) {
            return;
        }
        
        cart[index].quantity = Math.max(1, cart[index].quantity + change);
        cart[index].total = cart[index].quantity * cart[index].price;
        updateCartFooter();
        openCart();
    }
}

function removeFromCart(index) {
    cart.splice(index, 1);
    updateCartFooter();
    openCart();
}

function applyDiscount() {
    const discountInput = document.getElementById('discountCode');
    const discountCode = discountInput.value.trim().toUpperCase();

    // Si no se ingresó nada
    if (!discountCode) {
        discountInput.style.borderColor = 'red';
        setTimeout(() => {
            discountInput.style.borderColor = '';
        }, 2000);
        return;
    }

    // Buscar el código en la configuración
    const discount = deliveryConfig.discount_codes?.find(code =>
        code.code.toUpperCase() === discountCode
    );

    if (!discount) {
        discountInput.style.borderColor = 'red';
        setTimeout(() => {
            discountInput.style.borderColor = '';
        }, 2000);
        return;
    }

    // Aplicar descuento
    appliedDiscount = discount;
    const subtotal = cart.reduce((sum, item) => sum + item.total, 0);

    if (discount.type === 'fixed') {
        discountAmount = discount.value;
    } else if (discount.type === 'percentage') {
        discountAmount = (subtotal * discount.value) / 100;
    }

    openCart();

        const btn = document.querySelector('.discount-btn');
        if (btn) {
            btn.textContent = 'Listo ✓';
            btn.style.background = 'green';
            setTimeout(() => {
                btn.textContent = 'Cancelar';
                btn.style.background = '#ff4444';
            }, 1500);
        }
}
function cancelDiscount() {
    appliedDiscount = null;
    discountAmount = 0;
    
    const discountInput = document.getElementById('discountCode');
    if (discountInput) {
        discountInput.value = '';
    }
    openCart();
}
function selectDeliveryType(type) {
    selectedDeliveryType = type;
    openCart();
}
// 🔴 NUEVA FUNCIÓN: Cargar popups desde popup.json
async function loadPopupsFromJson() {
    try {
        const response = await fetch('/static/popup.json');
        if (response.ok) {
            const data = await response.json();
           // console.log('📋 Popups cargados desde JSON:', data.popups);
            return data.popups || [];
        }
    } catch (error) {
       // console.log('No hay popup.json disponible');
    }
    return [];
}
 async function loadDeliveryConfig() {
    try {
        const response = await fetch('/static/cupon_delivery.json');
     if (response.ok) {
            const config = await response.json();
            deliveryConfig = config;
           // console.log('Configuración de delivery cargada:', deliveryConfig);
        }
    } catch (error) {
        console.warn('No se pudo cargar cupon_delivery.json, usando valor por defecto');
        deliveryConfig = { delivery_cost: 10, discount_codes: [] };
    }
 } 

async function scanRealPopups() {
    const popupsFromJson = await loadPopupsFromJson();
    const realPopups = {};
    
    popupsFromJson.forEach(popup => {
        const pageNumber = popup.page;
        
        if (!realPopups[pageNumber]) {
            realPopups[pageNumber] = [];
        }
        
        // Usar image_path directamente del JSON
        realPopups[pageNumber].push({
            ...popup,
            imagePath: popup.image_path
        });
    });
    
   // console.log('🎊 Popups procesados por página:', realPopups);
    return realPopups;
}

async function loadRuletaConfig() {
    try {
       // console.log('Intentando cargar ruleta.json...');
        const response = await fetch('/static/ruleta.json');
       // console.log('Respuesta del servidor:', response.status, response.statusText);
        
        if (response.ok) {
            const data = await response.json();
            ruletaData = data.ruletas || [];
           // console.log('Configuración de ruletas cargada:', ruletaData);
            return ruletaData;
        } else {
          //  console.error('Error HTTP:', response.status);
        }
    } catch (error) {
      //  console.error('Error cargando ruleta.json:', error);
    }
    return [];
}

function sendWhatsApp() {
    if (cart.length === 0) return;
    
    let message = "*PEDIDO DESDE CATÁLOGO*\n\n";
    
    cart.forEach((item, index) => {
        message += `*${index + 1}. ${item.name}*\n`;
        if (item.isPopup) {
            message += `   • Tipo: Oferta Especial\n`;
        }
        
        // Agregar SKU/Item si existe
        if (item.item && item.item.trim() !== '' && item.item !== 'Sin descripción') {
            message += `   • Item: ${item.item}\n`;
        }
        
        if (item.selectedAttributes) {
            if (item.type === 'variable') {
                const selectedAttrs = item.selectedAttributes;
                
                if (item.variants && selectedAttrs) {
                    let primaryAttribute = null;
                    let secondaryAttribute = null;
                    let primaryType = null;
                    let secondaryType = null;
                    
                    Object.entries(selectedAttrs).forEach(([key, value]) => {
                        if (item.variants[value]) {
                            primaryAttribute = value;
                            
                            const colorNames = ['rojo', 'azul', 'verde', 'amarillo', 'blanco', 'negro', 'rosa', 'morado', 'naranja', 'gris', 'celeste', 'turquesa', 'marron', 'beige', 'crema', 'melón', 'melon', 'acero', 'coral', 'plateado', 'plomo', 'palo rosa', 'verde agua', 'verde menta'];
                            const isColor = colorNames.some(color => value.toLowerCase().includes(color.toLowerCase()));
                            const isSize = /^[SMLX]+$|^\d+$/.test(value);
                            
                            if (isColor) primaryType = 'Color';
                            else if (isSize) primaryType = 'Talla';
                            else primaryType = 'Modelo';
                            
                            const variant = item.variants[value];
                            if (variant && variant.attributeType) {
                                secondaryType = variant.attributeType === 'talla' ? 'Talla' : 
                                               variant.attributeType === 'modelo' ? 'Modelo' : 'Color';
                            }
                        } else {
                            secondaryAttribute = value;
                        }
                    });
                    
                    if (primaryAttribute && primaryType) {
                        message += `   • ${primaryType}: ${primaryAttribute}\n`;
                    }
                    if (secondaryAttribute && secondaryType) {
                        message += `   • ${secondaryType}: ${secondaryAttribute}\n`;
                    }
                }
            } else {
                // Productos simples
                Object.entries(item.selectedAttributes).forEach(([key, value]) => {
                    const keyName = key === 'colors' ? 'Color' : 
                                   key === 'tallas' ? 'Talla' : 
                                   key === 'modelos' ? 'Modelo' : key;
                    message += `   • ${keyName}: ${value}\n`;
                });
            }
        }
        
        message += `   • Cantidad: ${item.quantity}\n`;
        if (item.isFreeItem || item.price === 0) {
            message += `   • Precio: ¡GRATIS!\n`;
        } else {
            message += `   • Precio unitario: S/ ${item.price.toFixed(2)}\n`;
            message += `   • Subtotal: S/ ${item.total.toFixed(2)}\n`;
        }
        message += "\n";
    });
    
    const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
    const finalTotal = subtotal - discountAmount;

    // Determinar texto de delivery
    let deliveryText;
    if (selectedDeliveryType === 'lima') {
        deliveryText = 'Lima (Costo de envío adicional)';
    } else if (selectedDeliveryType === 'provincia') {
        deliveryText = 'Provincia (Costo de envío adicional)';
    } else {
        deliveryText = 'Recojo en Tienda';
    }

    message += "━━━━━━━━━━━━━━━━━━━\n";
    message += `*RESUMEN DE PEDIDO:*\n`;
    message += `• Subtotal: S/ ${subtotal.toFixed(2)}\n`;
    message += `• Delivery: ${deliveryText}\n`;
    if (appliedDiscount) {
        message += `• Descuento (${appliedDiscount.code}): -S/ ${discountAmount.toFixed(2)}\n`;
    }
    message += `• *TOTAL FINAL: S/ ${finalTotal.toFixed(2)}*`;

    const whatsappUrl = `https://wa.me/51980507709?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
}

document.addEventListener('DOMContentLoaded', async () => {
    // Cargar configuración de delivery
    await loadDeliveryConfig();
    
    await initializeLazyLoading();
    
    setTimeout(async () => {
        pagePopups = await scanRealPopups();
    }, 1000); 
});

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
    document.body.classList.remove('modal-open');
}


// Cargar configuración solo una vez al iniciar
document.addEventListener('DOMContentLoaded', () => {
    loadDeliveryConfig();
});

// Cerrar modales al hacer click fuera
window.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.style.display = 'none';
        document.body.classList.remove('modal-open');
    }
});