// Global Variables
let anatomyData = {};
let selectedPart = null;
let highlightedMesh = null;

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
            
            // Process meshes
            if (entity.object3D) {
                entity.object3D.traverse((node) => {
                    if (node.isMesh) {
                        node.el = entity;
                        node.userData = node.userData || {};
                        if (!node.name || node.name.trim() === '') {
                            node.name = `Part_${config.id}_${Math.random().toString(36).substr(2, 9)}`;
                        }
                    }
                });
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
            clearSelection();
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
    if (highlightedMesh && highlightedMesh.material) {
        highlightedMesh.material.emissive.setHex(highlightedMesh.userData.originalEmissive || 0x000000);
        if (highlightedMesh.el) {
            highlightedMesh.el.classList.remove('highlighted');
        }
    }
    
    // Store selection
    selectedPart = name;
    highlightedMesh = mesh;
    
    // Highlight new selection
    if (mesh && mesh.material) {
        // Save original color
        mesh.userData.originalEmissive = mesh.material.emissive.getHex();
        
        // Apply highlight
        mesh.material.emissive.setHex(0x00ffff); // Cyan
        mesh.material.emissiveIntensity = 0.8;
        
        // Add visual effect
        if (mesh.el) {
            mesh.el.classList.add('highlighted');
        }
    }
    
    // Update UI
    updatePartInfo(name);
    
    // Ensure layer is visible
    ensureLayerVisible(name);
}

// Clear selection
function clearSelection() {
    if (highlightedMesh && highlightedMesh.material) {
        highlightedMesh.material.emissive.setHex(highlightedMesh.userData.originalEmissive || 0x000000);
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
    partName.textContent = name;
    
    if (anatomyData[name]) {
        const data = anatomyData[name];
        partDesc.textContent = data.description || 'No description available.';
        partSystem.textContent = data.system || '-';
        partFunction.textContent = data.function || '-';
        partType.textContent = data.type || '-';
    } else {
        partDesc.textContent = 'No detailed information available for this part.';
        partSystem.textContent = '-';
        partFunction.textContent = '-';
        partType.textContent = '-';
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

// Focus on specific part
function focusOnPart(partName) {
    clearSelection();
    
    // Try to find the part
    let foundMesh = null;
    const models = document.querySelectorAll('.anatomy-model');
    
    models.forEach(model => {
        if (model.object3D) {
            model.object3D.traverse((node) => {
                if (node.isMesh && node.name === partName) {
                    foundMesh = node;
                }
            });
        }
    });
    
    if (foundMesh) {
        selectPart(partName, foundMesh);
        
        // Try to focus camera (this might not work perfectly with orbit controls)
        const cameraRig = document.querySelector('[orbit-controls]');
        if (cameraRig) {
            const targetPos = foundMesh.getWorldPosition(new THREE.Vector3());
            targetPos.multiplyScalar(0.01);
            
            // Set orbit controls target
            cameraRig.setAttribute('orbit-controls', 'target', `${targetPos.x} ${targetPos.y} ${targetPos.z}`);
        }
    } else {
        // Just show info
        updatePartInfo(partName);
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