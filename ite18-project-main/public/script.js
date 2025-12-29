// Global Variables
let anatomyData = {};
let selectedPart = null;
let highlightedMesh = null;
let meshRegistry = new Map(); // Store all meshes by name for quick lookup

// DOM Elements
const loadingScreen = document.getElementById('loading-screen');
const loadingText = document.getElementById('loading-text');
const loadStatus = document.getElementById('load-status');
const progressFill = document.querySelector('.progress-fill');
const progressText = document.querySelector('.progress-text');
const partName = document.getElementById('part-name');
const partDesc = document.getElementById('part-description');
const partSystem = document.getElementById('part-system');
const partFunction = document.getElementById('part-function');
const partType = document.getElementById('part-type');

// Model configurations
const MODEL_CONFIGS = [
    { id: 'organs', src: 'models/splanchnology.glb', name: 'Organs', icon: '🫀', visible: true },
    { id: 'muscles', src: 'models/myology.glb', name: 'Muscles', icon: '💪', visible: true },
    { id: 'vessels', src: 'models/angiology.glb', name: 'Blood Vessels', icon: '🩸', visible: false },
    { id: 'nerves', src: 'models/neurology.glb', name: 'Nerves', icon: '🧠', visible: false }
];

// Load anatomy data first
async function loadAnatomyData() {
    try {
        const response = await fetch('data/anatomy.json');
        anatomyData = await response.json();
        console.log('Anatomy data loaded:', Object.keys(anatomyData).length, 'parts');
        updateLoadStatus('Anatomy data loaded');
    } catch (error) {
        console.error('Error loading anatomy data:', error);
        anatomyData = {}; // Initialize empty data
        updateLoadStatus('Using default anatomy data');
    }
}

// Update loading progress
function updateProgress(loaded, total) {
    const progress = (loaded / total) * 100;
    progressFill.style.width = `${progress}%`;
    progressText.textContent = `${Math.round(progress)}%`;
}

function updateLoadStatus(text) {
    if (loadStatus) {
        loadStatus.textContent = text;
    }
}

// Load a single model
async function loadModel(config) {
    return new Promise((resolve, reject) => {
        const entity = document.createElement('a-entity');
        entity.setAttribute('id', config.id);
        entity.setAttribute('gltf-model', config.src);
        entity.setAttribute('position', '0 0 0');
        entity.setAttribute('scale', '1.2, 1.2, 1.2');
        entity.setAttribute('visible', config.visible);
        entity.classList.add('clickable', 'anatomy-model');
        
        // Add click handler
        entity.addEventListener('click', (event) => {
            if (event.detail && event.detail.intersection) {
                const mesh = event.detail.intersection.object;
                const partName = mesh.name || 'Unnamed Part';
                selectPart(partName, mesh);
            }
        });
        
        // Handle model loaded event
        entity.addEventListener('model-loaded', () => {
            console.log(`Model loaded: ${config.name}`);
            
            // Process meshes and register them
            if (entity.object3D) {
                entity.object3D.traverse((node) => {
                    if (node.isMesh) {
                        node.el = entity;
                        node.userData = node.userData || {};
                        if (!node.name || node.name.trim() === '') {
                            node.name = `Part_${config.id}_${Math.random().toString(36).substr(2, 9)}`;
                        }
                        
                        // Register mesh in the registry with multiple name variations
                        const meshName = node.name.trim();
                        if (meshName && meshName !== '') {
                            const nameLower = meshName.toLowerCase();
                            
                            // Store by original name
                            if (!meshRegistry.has(meshName)) {
                                meshRegistry.set(meshName, []);
                            }
                            meshRegistry.get(meshName).push({ mesh: node, layer: config.id });
                            
                            // Also store by lowercase for easier lookup
                            if (nameLower !== meshName) {
                                if (!meshRegistry.has(nameLower)) {
                                    meshRegistry.set(nameLower, []);
                                }
                                meshRegistry.get(nameLower).push({ mesh: node, layer: config.id });
                            }
                            
                            // Store individual words for partial matching
                            const words = nameLower.split(/[\s_\-\.]+/).filter(w => w.length > 2);
                            words.forEach(word => {
                                if (!meshRegistry.has(word)) {
                                    meshRegistry.set(word, []);
                                }
                                meshRegistry.get(word).push({ mesh: node, layer: config.id });
                            });
                        }
                    }
                });
            }
            
            console.log(`Registered ${meshRegistry.size} mesh name variations from ${config.name}`);
            
            // Log some sample mesh names for debugging
            const sampleNames = [];
            if (entity.object3D) {
                entity.object3D.traverse((node) => {
                    if (node.isMesh && node.name && sampleNames.length < 10) {
                        sampleNames.push(node.name);
                    }
                });
            }
            if (sampleNames.length > 0) {
                console.log(`Sample mesh names from ${config.name}:`, sampleNames);
            }
            
            resolve(entity);
        });
        
        // Handle errors
        entity.addEventListener('model-error', (error) => {
            console.error(`Error loading ${config.name}:`, error);
            reject(error);
        });
        
        // Add to scene
        const container = document.getElementById('model-container');
        container.appendChild(entity);
    });
}

// Load all models
async function loadAllModels() {
    updateLoadStatus('Starting model loading...');
    updateProgress(0, MODEL_CONFIGS.length);
    
    const container = document.getElementById('model-container');
    
    for (let i = 0; i < MODEL_CONFIGS.length; i++) {
        const config = MODEL_CONFIGS[i];
        updateLoadStatus(`Loading ${config.name}...`);
        
        try {
            await loadModel(config);
            updateProgress(i + 1, MODEL_CONFIGS.length);
            console.log(`Successfully loaded: ${config.name}`);
        } catch (error) {
            console.error(`Failed to load ${config.name}:`, error);
            updateProgress(i + 1, MODEL_CONFIGS.length);
        }
    }
    
    // Final update
    updateLoadStatus('All models processed');
    loadingText.textContent = 'Ready!';
    
    // Hide loading screen after a short delay
    setTimeout(() => {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
            loadingScreen.style.display = 'none';
            console.log('Loading complete - UI ready');
        }, 500);
    }, 1000);
}

// Initialize everything
async function init() {
    console.log('Initializing Anatomy Explorer...');
    
    // Wait for scene to load
    const scene = document.querySelector('a-scene');
    await scene.hasLoaded;
    console.log('A-Frame scene loaded');
    
    // Load anatomy data
    await loadAnatomyData();
    
    // Load models
    await loadAllModels();
    
    // Initialize UI event listeners
    initUIListeners();
}

// Initialize UI event listeners
function initUIListeners() {
    // Update layer toggle buttons
    MODEL_CONFIGS.forEach(config => {
        const layerElement = document.querySelector(`.layer-item[onclick*="${config.id}"]`);
        if (layerElement) {
            const model = document.getElementById(config.id);
            if (model) {
                const isVisible = model.getAttribute('visible') !== 'false';
                if (isVisible) {
                    layerElement.classList.add('active');
                } else {
                    layerElement.classList.remove('active');
                }
            }
        }
    });
    
    // Add keyboard shortcuts
    document.addEventListener('keydown', handleKeydown);

    // Force vessels and nerves to start OFF
    document.querySelector('.layer-item[onclick*="vessels"]')?.classList.remove('active');
    document.querySelector('.layer-item[onclick*="nerves"]')?.classList.remove('active');

}

// Keyboard shortcuts
function handleKeydown(event) {
    switch(event.key) {
        case 'Escape':
            // Close modal if open, otherwise clear selection
            const modal = document.getElementById('organ-modal');
            if (modal && modal.classList.contains('show')) {
                closeOrganModal();
            } else {
                clearSelection();
            }
            break;
        case '1':
            toggleLayer('organs');
            break;
        case '2':
            toggleLayer('muscles');
            break;
        case '3':
            toggleLayer('vessels');
            break;
        case '4':
            toggleLayer('nerves');
            break;
        case 'r':
        case 'R':
            resetView();
            break;
    }
}

// Select a part
function selectPart(name, mesh) {
    // Clear previous selection
    if (highlightedMesh) {
        const prevMaterial = Array.isArray(highlightedMesh.material) 
            ? highlightedMesh.material[0] 
            : highlightedMesh.material;
        
        if (prevMaterial && prevMaterial.emissive) {
            prevMaterial.emissive.setHex(highlightedMesh.userData.originalEmissive || 0x000000);
        }
        if (highlightedMesh.el) {
            highlightedMesh.el.classList.remove('highlighted');
        }
    }
    
    // Store selection
    selectedPart = name;
    highlightedMesh = mesh;
    
    // Highlight new selection
    if (mesh) {
        const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        
        if (material) {
            // Save original color
            if (material.emissive) {
                mesh.userData.originalEmissive = material.emissive.getHex();
                // Apply highlight
                material.emissive.setHex(0x00ffff); // Cyan
                if (material.emissiveIntensity !== undefined) {
                    material.emissiveIntensity = 0.8;
                }
            } else {
                // If no emissive, try to add it
                if (material.color) {
                    mesh.userData.originalColor = material.color.getHex();
                    material.color.setHex(0x00ffff);
                }
            }
        }
        
        // Add visual effect
        if (mesh.el) {
            mesh.el.classList.add('highlighted');
        }
    }
    
    // Update UI
    updatePartInfo(name);
    
    // Ensure layer is visible
    ensureLayerVisible(name);
    
    // Make sure info panel is visible
    const infoPanel = document.getElementById('info-panel');
    if (infoPanel) {
        infoPanel.style.display = 'block';
        infoPanel.style.opacity = '1';
        infoPanel.style.visibility = 'visible';
        
        // Scroll into view
        setTimeout(() => {
            infoPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            const uiContainer = document.getElementById('ui');
            if (uiContainer) {
                uiContainer.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }, 50);
    }
}

// Clear selection
function clearSelection() {
    if (highlightedMesh) {
        const material = Array.isArray(highlightedMesh.material) 
            ? highlightedMesh.material[0] 
            : highlightedMesh.material;
        
        if (material) {
            if (material.emissive && highlightedMesh.userData.originalEmissive !== undefined) {
                material.emissive.setHex(highlightedMesh.userData.originalEmissive);
            } else if (material.color && highlightedMesh.userData.originalColor !== undefined) {
                material.color.setHex(highlightedMesh.userData.originalColor);
            }
        }
        
        if (highlightedMesh.el) {
            highlightedMesh.el.classList.remove('highlighted');
        }
        highlightedMesh = null;
    }
    
    selectedPart = null;
    
    // Reset UI
    partName.textContent = 'Human Body';
    partDesc.textContent = 'Click on any highlighted part to learn more about human anatomy.';
    partSystem.textContent = '-';
    partFunction.textContent = '-';
    partType.textContent = '-';
}

// Update part info
function updatePartInfo(name) {
    console.log(`updatePartInfo called with: "${name}"`);
    console.log(`Available anatomy data keys:`, Object.keys(anatomyData));
    
    // Try to find matching data in anatomy.json (case-insensitive)
    let data = null;
    let displayName = name;
    
    // First try exact match
    if (anatomyData[name]) {
        data = anatomyData[name];
        displayName = name;
        console.log(`Found exact match: ${name}`);
    } else {
        // Try case-insensitive match
        const matchingKey = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === name.toLowerCase()
        );
        if (matchingKey) {
            data = anatomyData[matchingKey];
            displayName = matchingKey; // Use the proper capitalized name from JSON
            console.log(`Found case-insensitive match: ${matchingKey}`);
        } else {
            console.log(`No match found for: ${name}`);
        }
    }
    
    if (partName) {
        partName.textContent = displayName;
        console.log(`Updated part name to: ${displayName}`);
    }
    
    if (data) {
        if (partDesc) partDesc.textContent = data.description || 'No description available.';
        if (partSystem) partSystem.textContent = data.system || '-';
        if (partFunction) partFunction.textContent = data.function || '-';
        if (partType) partType.textContent = data.type || '-';
        console.log(`✅ Info panel updated successfully!`);
        console.log(`📋 Displaying:`, {
            name: displayName,
            description: data.description?.substring(0, 50) + '...',
            system: data.system,
            function: data.function
        });
    } else {
        if (partDesc) partDesc.textContent = 'No detailed information available for this part.';
        if (partSystem) partSystem.textContent = '-';
        if (partFunction) partFunction.textContent = '-';
        if (partType) partType.textContent = '-';
        console.log(`No data found, showing default message`);
    }
}

// Toggle layer visibility
function toggleLayer(layerId) {
    const layer = document.getElementById(layerId);
    if (!layer) return;

    const isVisible = layer.getAttribute('visible') === true || layer.getAttribute('visible') === 'true';

    // Proper toggle
    layer.setAttribute('visible', !isVisible);

    // Update UI
    const btn = document.querySelector(`.layer-item[onclick*="${layerId}"]`);
    if (btn) btn.classList.toggle('active', !isVisible);
}

// Ensure layer is visible when part is selected
function ensureLayerVisible(partName) {
    const partData = anatomyData[partName];
    if (!partData) return;
    
    const system = (partData.system || '').toLowerCase();
    
    // Determine which layer to show based on system
    if (system.includes('organ') || system.includes('visceral') || 
        system.includes('digestive') || system.includes('respiratory')) {
        document.getElementById('organs').setAttribute('visible', 'true');
        // Update UI button
        document.querySelector('.layer-item[onclick*="organs"]')?.classList.add('active');
    } else if (system.includes('muscle')) {
        document.getElementById('muscles').setAttribute('visible', 'true');
        document.querySelector('.layer-item[onclick*="muscles"]')?.classList.add('active');
    } else if (system.includes('vessel') || system.includes('circulatory')) {
        document.getElementById('vessels').setAttribute('visible', 'true');
        document.querySelector('.layer-item[onclick*="vessels"]')?.classList.add('active');
    } else if (system.includes('nerve') || system.includes('nervous')) {
        document.getElementById('nerves').setAttribute('visible', 'true');
        document.querySelector('.layer-item[onclick*="nerves"]')?.classList.add('active');
    }
}

// Map organs to their corresponding layers
const ORGAN_LAYER_MAP = {
    'heart': 'organs',       // Heart is in splanchnology (internal organs)
    'brain': 'nerves',        // Brain is in neurology (nervous system)
    'lungs': 'organs',       // Lungs are in splanchnology (respiratory organs)
    'liver': 'organs',       // Liver is in splanchnology (digestive organs)
    'femur': 'muscles',      // Femur might be visible in myology
    'aorta': 'vessels'       // Aorta is in angiology (blood vessels)
};

// Map common organ names to possible variations in GLB files
const ORGAN_NAME_VARIATIONS = {
    'heart': ['heart', 'cor', 'cardiac', 'cardio', 'myocardium', 'atrium', 'ventricle', 'auricle'],
    'brain': ['brain', 'cerebrum', 'cerebellum', 'encephalon', 'cerebral', 'cortex', 'neural'],
    'lungs': ['lung', 'pulmo', 'pulmonary', 'bronchus', 'bronchi', 'alveoli', 'respiratory'],
    'liver': ['liver', 'hepar', 'hepatic', 'hepat', 'lobule'],
    'femur': ['femur', 'femoral', 'thigh', 'bone'],
    'aorta': ['aorta', 'aortic', 'artery', 'arterial']
};

// Show organ modal popup
function showOrganModal(organName, organData) {
    const modal = document.getElementById('organ-modal');
    const modalName = document.getElementById('modal-organ-name');
    const modalDesc = document.getElementById('modal-description');
    const modalSystem = document.getElementById('modal-system');
    const modalFunction = document.getElementById('modal-function');
    
    if (modal && organData) {
        modalName.textContent = organName.toUpperCase();
        modalDesc.textContent = organData.description || 'No description available.';
        modalSystem.textContent = organData.system || '-';
        modalFunction.textContent = organData.function || '-';
        
        modal.classList.add('show');
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }
}

// Close organ modal
function closeOrganModal(event) {
    const modal = document.getElementById('organ-modal');
    if (modal) {
        modal.classList.remove('show');
        document.body.style.overflow = ''; // Restore scrolling
    }
    // Prevent event bubbling if called from button
    if (event) {
        event.stopPropagation();
    }
}

// Focus on specific part
function focusOnPart(partName) {
    console.log(`focusOnPart called with: "${partName}"`);
    clearSelection();
    
    // Normalize part name for matching
    const normalizedName = partName.toLowerCase().trim();
    const capitalizedName = partName.charAt(0).toUpperCase() + partName.slice(1).toLowerCase();
    
    console.log(`Looking for: "${normalizedName}" in anatomy.json`);
    
    // Determine which layer to show based on organ type
    const targetLayerId = ORGAN_LAYER_MAP[normalizedName];
    
    // Ensure the target layer is visible
    if (targetLayerId) {
        const targetLayer = document.getElementById(targetLayerId);
        if (targetLayer) {
            targetLayer.setAttribute('visible', 'true');
            document.querySelector(`.layer-item[onclick*="${targetLayerId}"]`)?.classList.add('active');
        }
    }
    
    // Try to find the mesh using the registry
    let foundMesh = null;
    let foundEntry = null;
    
    // Strategy 1: Direct lookup (exact match, case-insensitive)
    if (meshRegistry.has(normalizedName)) {
        const entries = meshRegistry.get(normalizedName);
        // Prefer mesh from target layer if specified
        if (targetLayerId && entries.length > 1) {
            foundEntry = entries.find(e => e.layer === targetLayerId) || entries[0];
        } else {
            foundEntry = entries[0];
        }
        foundMesh = foundEntry?.mesh;
    }
    
    // Strategy 2: Try capitalized version
    if (!foundMesh) {
        const capitalizedLower = capitalizedName.toLowerCase();
        if (meshRegistry.has(capitalizedLower)) {
            const entries = meshRegistry.get(capitalizedLower);
            if (targetLayerId && entries.length > 1) {
                foundEntry = entries.find(e => e.layer === targetLayerId) || entries[0];
            } else {
                foundEntry = entries[0];
            }
            foundMesh = foundEntry?.mesh;
        }
    }
    
    // Strategy 3: Try anatomy.json key (e.g., "Heart", "Brain")
    if (!foundMesh) {
        const anatomyKey = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === normalizedName
        );
        if (anatomyKey) {
            const keyLower = anatomyKey.toLowerCase();
            if (meshRegistry.has(keyLower)) {
                const entries = meshRegistry.get(keyLower);
                if (targetLayerId && entries.length > 1) {
                    foundEntry = entries.find(e => e.layer === targetLayerId) || entries[0];
                } else {
                    foundEntry = entries[0];
                }
                foundMesh = foundEntry?.mesh;
            }
        }
    }
    
    // Strategy 4: Search through all registry entries for partial matches (more aggressive)
    if (!foundMesh) {
        const searchTerms = [normalizedName];
        
        // Add known variations from ORGAN_NAME_VARIATIONS
        if (ORGAN_NAME_VARIATIONS[normalizedName]) {
            searchTerms.push(...ORGAN_NAME_VARIATIONS[normalizedName]);
        }
        
        // Add variations
        if (normalizedName.length > 3) {
            searchTerms.push(normalizedName.substring(0, 3));
            searchTerms.push(normalizedName.substring(0, 4));
        }
        
        // Add anatomy.json variations
        const anatomyKey = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === normalizedName
        );
        if (anatomyKey) {
            searchTerms.push(anatomyKey.toLowerCase());
            if (anatomyKey.length > 3) {
                searchTerms.push(anatomyKey.toLowerCase().substring(0, 3));
            }
        }
        
        // Try each search term
        for (const searchTerm of searchTerms) {
            if (foundMesh) break;
            
            for (const [key, entries] of meshRegistry.entries()) {
                const keyLower = key.toLowerCase();
                
                // Multiple matching strategies
                const matches = 
                    keyLower === searchTerm ||
                    keyLower.includes(searchTerm) ||
                    searchTerm.includes(keyLower) ||
                    keyLower.startsWith(searchTerm) ||
                    searchTerm.startsWith(keyLower) ||
                    (searchTerm.length >= 3 && keyLower.includes(searchTerm.substring(0, 3)));
                
                if (matches) {
                    // Prefer target layer
                    if (targetLayerId) {
                        foundEntry = entries.find(e => e.layer === targetLayerId);
                        if (foundEntry) {
                            foundMesh = foundEntry.mesh;
                            break;
                        }
                    }
                    // Otherwise take first match
                    if (!foundMesh && entries.length > 0) {
                        foundEntry = entries[0];
                        foundMesh = foundEntry.mesh;
                    }
                }
            }
        }
    }
    
    // Strategy 5: If still not found, search all meshes directly (fallback)
    if (!foundMesh) {
        const allModels = Array.from(document.querySelectorAll('.anatomy-model'));
        const searchTerms = [normalizedName, capitalizedName.toLowerCase()];
        const anatomyKey = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === normalizedName
        );
        if (anatomyKey) searchTerms.push(anatomyKey.toLowerCase());
        
        for (const model of allModels) {
            if (model && model.object3D) {
                model.object3D.traverse((node) => {
                    if (node.isMesh && !foundMesh) {
                        const meshName = (node.name || '').toLowerCase();
                        for (const term of searchTerms) {
                            if (meshName.includes(term) || term.includes(meshName) || 
                                meshName === term) {
                                foundMesh = node;
                                foundEntry = { mesh: node, layer: model.id };
                                break;
                            }
                        }
                    }
                });
                if (foundMesh) break;
            }
        }
    }
    
    // If found, select and highlight it
    if (foundMesh) {
        // Use the proper name from anatomy.json if available
        const displayName = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === normalizedName
        ) || capitalizedName;
        
        selectPart(displayName, foundMesh);
        console.log(`Found and selected: ${displayName} (from layer: ${foundEntry?.layer || 'unknown'})`);
        
        // Also show the modal popup
        const anatomyKeyForModal = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === normalizedName
        );
        if (anatomyKeyForModal && anatomyData[anatomyKeyForModal]) {
            showOrganModal(displayName, anatomyData[anatomyKeyForModal]);
        }
        
        // Also show the modal popup
        const anatomyKey = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === normalizedName
        );
        if (anatomyKey && anatomyData[anatomyKey]) {
            showOrganModal(displayName, anatomyData[anatomyKey]);
        }
    } else {
        // If mesh not found, still show the info from anatomy.json
        // Find the matching key in anatomy.json (case-insensitive)
        const anatomyKey = Object.keys(anatomyData).find(key => 
            key.toLowerCase() === normalizedName
        );
        
        const displayName = anatomyKey || capitalizedName;
        
        // Show the modal popup with organ information
        if (anatomyKey && anatomyData[anatomyKey]) {
            showOrganModal(displayName, anatomyData[anatomyKey]);
        } else {
            // Fallback: still update the info panel
            updatePartInfo(displayName);
        }
        
        console.log(`✅ Quick Select: "${partName}" → Found "${displayName}" in anatomy.json`);
        console.log(`📋 Info panel updated with:`, {
            name: displayName,
            description: anatomyData[anatomyKey]?.description?.substring(0, 50) + '...',
            system: anatomyData[anatomyKey]?.system,
            function: anatomyData[anatomyKey]?.function
        });
        console.log(`👀 Look at the INFO PANEL in the left sidebar (below the header) to see the details!`);
        
        // Log what data we're showing
        if (anatomyKey && anatomyData[anatomyKey]) {
            console.log('Full data:', anatomyData[anatomyKey]);
        }
        
        // Show relevant mesh names that might match (for debugging)
        const allKeys = Array.from(meshRegistry.keys());
        const relevantKeys = allKeys.filter(key => {
            const keyLower = key.toLowerCase();
            return keyLower.includes(normalizedName) || 
                   normalizedName.includes(keyLower) ||
                   keyLower.includes(normalizedName.substring(0, 3)) ||
                   normalizedName.substring(0, 3).includes(keyLower);
        });
        
        console.log(`Registry has ${meshRegistry.size} name variations.`);
        if (relevantKeys.length > 0) {
            console.log(`Found ${relevantKeys.length} potentially relevant keys:`, relevantKeys.slice(0, 20));
        }
    }
}

// Show all layers
function showAllLayers() {
    MODEL_CONFIGS.forEach(config => {
        const layer = document.getElementById(config.id);
        if (layer) {
            layer.setAttribute('visible', 'true');
        }
        // Update UI
        document.querySelector(`.layer-item[onclick*="${config.id}"]`)?.classList.add('active');
    });
}

// Hide all layers
function hideAllLayers() {
    MODEL_CONFIGS.forEach(config => {
        const layer = document.getElementById(config.id);
        if (layer) {
            layer.setAttribute('visible', 'false');
        }
        // Update UI
        document.querySelector(`.layer-item[onclick*="${config.id}"]`)?.classList.remove('active');
    });
}

// Reset view
function resetView() {
    const camera = document.querySelector('[camera]');
    if (!camera) return;

    clearSelection();

    // Reset position
    camera.setAttribute('position', '-0.3 2 2');

    // Reset look-controls rotation
    const look = camera.components['look-controls'];
    if (look) {
        look.pitchObject.rotation.set(0, 0, 0); 
        look.yawObject.rotation.set(0, 0, 0);   
        look.el.object3D.rotation.set(THREE.MathUtils.degToRad(-25), 0, 0); 
        look.prevTime = performance.now(); 
    }
}


// Start initialization when page loads
window.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, starting initialization...');
    init().catch(error => {
        console.error('Initialization failed:', error);
        // Hide loading screen on error
        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 2000);
    });
});

// Prevent right-click on canvas
document.addEventListener('contextmenu', (event) => {
    if (event.target.tagName === 'CANVAS') {
        event.preventDefault();
    }
});

AFRAME.registerComponent('movement-controls', {
  schema: {
    speed: {type: 'number', default: 0.1}
  },

  init: function () {
    this.direction = new THREE.Vector3();
    this.keys = {};

    window.addEventListener('keydown', e => this.keys[e.code] = true);
    window.addEventListener('keyup', e => this.keys[e.code] = false);
  },

  tick: function () {
    const rig = this.el;
    const speed = this.data.speed;

    // W/S Forward & Back
    if (this.keys['KeyW']) rig.object3D.position.z -= speed;
    if (this.keys['KeyS']) rig.object3D.position.z += speed;

    // A/D Left & Right
    if (this.keys['KeyA']) rig.object3D.position.x -= speed;
    if (this.keys['KeyD']) rig.object3D.position.x += speed;

    // Space / Shift Up & Down
    if (this.keys['Space']) rig.object3D.position.y += speed;
    if (this.keys['ShiftLeft']) rig.object3D.position.y -= speed;
  }
});