// Global Variables
let anatomyData = {};
let selectedPart = null;
let highlightedMesh = null;
let allMeshes = []; // Store all meshes for searching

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
    { id: 'organs', src: 'models/splanchnology1.glb', name: 'Organs', icon: '🫀', visible: true },
    { id: 'muscles', src: 'models/myology.glb', name: 'Muscles', icon: '💪', visible: true },
    { id: 'vessels', src: 'models/angiology1.glb', name: 'Blood Vessels', icon: '🩸', visible: false },
    { id: 'nerves', src: 'models/neurology1.glb', name: 'Nerves', icon: '🧠', visible: false }
];

// ============================================
// MESH NAME MAPPING - UPDATE THIS AFTER CHECKING CONSOLE LOGS
// ============================================
const PART_TO_MESH_MAP = {
    // Format: 'AnatomyName': { meshNames: ['possible', 'mesh', 'names'], layer: 'layerId' }
    'Heart': { 
        meshNames: ['heart', 'Heart', 'cor', 'cardiac'], 
        layer: 'organs',
        position: { x: 0, y: 1.3, z: 0 }
    },
    'Brain': { 
        meshNames: ['brain', 'Brain', 'cerebrum', 'encephalon'], 
        layer: 'organs',
        position: { x: 0, y: 1.7, z: 0 }
    },
    'Lungs': { 
        meshNames: ['lung', 'Lung', 'lungs', 'Lungs', 'pulmo'], 
        layer: 'organs',
        position: { x: 0, y: 1.3, z: 0 }
    },
    'Liver': { 
        meshNames: ['liver', 'Liver', 'hepar'], 
        layer: 'organs',
        position: { x: 0.1, y: 1.1, z: 0 }
    },
    'Stomach': { 
        meshNames: ['stomach', 'Stomach', 'gaster', 'ventriculus'], 
        layer: 'organs',
        position: { x: 0, y: 1.1, z: 0 }
    },
    'Eyes': { 
        meshNames: ['eye', 'Eye', 'eyes', 'Eyes', 'oculus'], 
        layer: 'organs',
        position: { x: 0, y: 1.65, z: 0.1 }
    },
    'Femur': { 
        meshNames: ['femur', 'Femur', 'thigh'], 
        layer: 'muscles',
        position: { x: 0.1, y: 0.5, z: 0 }
    }
};

// Load anatomy data first
async function loadAnatomyData() {
    try {
        const response = await fetch('data/anatomy.json');
        anatomyData = await response.json();
        console.log('Anatomy data loaded:', Object.keys(anatomyData).length, 'parts');
        updateLoadStatus('Anatomy data loaded');
    } catch (error) {
        console.error('Error loading anatomy data:', error);
        anatomyData = {};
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
        entity.setAttribute('scale', '1.2 1.2 1.2');
        entity.setAttribute('visible', config.visible);
        entity.classList.add('clickable', 'anatomy-model');
        
        // Add click handler
        entity.addEventListener('click', (event) => {
            console.log('Click event:', event);
            if (event.detail && event.detail.intersection) {
                const mesh = event.detail.intersection.object;
                const meshName = mesh.name || 'Unnamed Part';
                console.log('Clicked on mesh:', meshName);
                handleMeshClick(meshName, mesh, config.id);
            }
        });
        
        // Handle model loaded event
        entity.addEventListener('model-loaded', () => {
            console.log(`✅ Model loaded: ${config.name}`);
            
            // Process and catalog all meshes
            if (entity.object3D) {
                console.log(`📋 Meshes in ${config.name}:`);
                entity.object3D.traverse((node) => {
                    if (node.isMesh) {
                        node.el = entity;
                        node.layerId = config.id;
                        node.userData = node.userData || {};
                        
                        // Log mesh names - IMPORTANT FOR MAPPING!
                        console.log(`   - "${node.name}"`);
                        
                        // Store reference
                        allMeshes.push({
                            name: node.name,
                            mesh: node,
                            layer: config.id,
                            entity: entity
                        });
                    }
                });
            }
            
            resolve(entity);
        });
        
        entity.addEventListener('model-error', (error) => {
            console.error(`Error loading ${config.name}:`, error);
            reject(error);
        });
        
        const container = document.getElementById('model-container');
        container.appendChild(entity);
    });
}

// Handle mesh click - find matching anatomy data
function handleMeshClick(meshName, mesh, layerId) {
    // Try to find matching anatomy entry
    let anatomyKey = findAnatomyKeyByMeshName(meshName);
    
    if (anatomyKey) {
        selectPart(anatomyKey, mesh);
    } else {
        // No match found - just show the mesh name
        selectPart(meshName, mesh);
    }
}

// Find anatomy key by mesh name
function findAnatomyKeyByMeshName(meshName) {
    if (!meshName) return null;
    
    const lowerMeshName = meshName.toLowerCase();
    
    for (const [anatomyKey, config] of Object.entries(PART_TO_MESH_MAP)) {
        for (const possibleName of config.meshNames) {
            if (lowerMeshName.includes(possibleName.toLowerCase()) ||
                possibleName.toLowerCase().includes(lowerMeshName)) {
                return anatomyKey;
            }
        }
    }
    
    // Also check direct match with anatomy data
    for (const key of Object.keys(anatomyData)) {
        if (lowerMeshName.includes(key.toLowerCase())) {
            return key;
        }
    }
    
    return null;
}

// Find mesh by anatomy part name
function findMeshByPartName(partName) {
    const config = PART_TO_MESH_MAP[partName];
    
    if (!config) {
        console.log(`No mapping found for: ${partName}`);
        return null;
    }
    
    // Search all meshes for a match
    for (const meshData of allMeshes) {
        const meshNameLower = (meshData.name || '').toLowerCase();
        
        for (const possibleName of config.meshNames) {
            if (meshNameLower.includes(possibleName.toLowerCase())) {
                console.log(`Found mesh "${meshData.name}" for part "${partName}"`);
                return meshData;
            }
        }
    }
    
    console.log(`No mesh found for: ${partName}. Available meshes:`, allMeshes.map(m => m.name));
    return null;
}

// Load all models
async function loadAllModels() {
    updateLoadStatus('Starting model loading...');
    updateProgress(0, MODEL_CONFIGS.length);
    
    allMeshes = []; // Reset mesh catalog
    
    for (let i = 0; i < MODEL_CONFIGS.length; i++) {
        const config = MODEL_CONFIGS[i];
        updateLoadStatus(`Loading ${config.name}...`);
        
        try {
            await loadModel(config);
            updateProgress(i + 1, MODEL_CONFIGS.length);
        } catch (error) {
            console.error(`Failed to load ${config.name}:`, error);
            updateProgress(i + 1, MODEL_CONFIGS.length);
        }
    }
    
    updateLoadStatus('All models processed');
    loadingText.textContent = 'Ready!';
    
    // Log summary for debugging
    console.log('='.repeat(50));
    console.log('📊 MESH SUMMARY - Use these names in PART_TO_MESH_MAP:');
    console.log('='.repeat(50));
    allMeshes.forEach(m => console.log(`Layer: ${m.layer}, Name: "${m.name}"`));
    console.log('='.repeat(50));
    
    setTimeout(() => {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 500);
    }, 1000);
}

// Initialize everything
async function init() {
    console.log('Initializing Anatomy Explorer...');
    
    const scene = document.querySelector('a-scene');
    if (scene.hasLoaded) {
        console.log('A-Frame scene already loaded');
    } else {
        await new Promise(resolve => scene.addEventListener('loaded', resolve));
        console.log('A-Frame scene loaded');
    }
    
    await loadAnatomyData();
    await loadAllModels();
    initUIListeners();
}

// Initialize UI event listeners
function initUIListeners() {
    MODEL_CONFIGS.forEach(config => {
        const layerElement = document.querySelector(`.layer-item[onclick*="${config.id}"]`);
        if (layerElement) {
            if (config.visible) {
                layerElement.classList.add('active');
            } else {
                layerElement.classList.remove('active');
            }
        }
    });
    
    document.addEventListener('keydown', handleKeydown);
}

function focusOnPart(partName) {
    console.log(`🎯 Focusing on: ${partName}`);
    
    const meshData = findMeshByPartName(partName);
    const partConfig = PART_TO_MESH_MAP[partName];
    
    if (partConfig && partConfig.layer) {
        isolateLayer(partConfig.layer);
    }

    updatePartInfo(partName);

    if (meshData && meshData.mesh) {
        highlightMesh(meshData.mesh);
        zoomToFitMesh(meshData.mesh);
    } else {
        console.warn("Could not find mesh to zoom into. Check mesh names in console.");
    }
}

// Highlight a mesh
function highlightMesh(mesh) {
    if (!mesh || !mesh.material) return;
    
    // Clear previous highlight
    if (highlightedMesh && highlightedMesh.material && highlightedMesh !== mesh) {
        if (highlightedMesh.material.emissive) {
            highlightedMesh.material.emissive.setHex(highlightedMesh.userData.originalEmissive || 0x000000);
        }
    }
    
    // Store reference
    highlightedMesh = mesh;
    
    // Save original color and apply highlight
    if (mesh.material.emissive) {
        mesh.userData.originalEmissive = mesh.material.emissive.getHex();
        mesh.material.emissive.setHex(0x00ffff);
        mesh.material.emissiveIntensity = 0.8;
    }
    
    if (mesh.el) {
        mesh.el.classList.add('highlighted');
    }
}

// Move camera to position
function moveCameraToPosition(targetPos) {
    const camera = document.querySelector('[camera]');
    if (!camera) return;
    
    // Calculate camera position (offset from target)
    const cameraPos = {
        x: targetPos.x,
        y: targetPos.y + 0.3,
        z: targetPos.z + 1.5
    };
    
    // Animate camera movement
    camera.setAttribute('animation', {
        property: 'position',
        to: `${cameraPos.x} ${cameraPos.y} ${cameraPos.z}`,
        dur: 800,
        easing: 'easeOutQuad'
    });
}

function isolateLayer(targetLayerId) {
    MODEL_CONFIGS.forEach(config => {
        const layerEntity = document.getElementById(config.id);
        if (layerEntity) {
            // Only keep the target layer visible
            const isTarget = config.id === targetLayerId;
            layerEntity.setAttribute('visible', isTarget);
            
            // Update the UI buttons to match
            const btn = document.querySelector(`.layer-item[onclick*="${config.id}"]`);
            if (btn) btn.classList.toggle('active', isTarget);
        }
    });
}

function zoomToFitMesh(mesh) {
    const cameraEntity = document.querySelector('[camera]');
    if (!cameraEntity) return;

    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    const maxDim = Math.max(size.x, size.y, size.z);
    const distance = maxDim * 2.5;

    cameraEntity.setAttribute('orbit-controls', 'target', `${center.x} ${center.y} ${center.z}`);

    const newPos = {
        x: center.x,
        y: center.y,
        z: center.z + distance
    };

    cameraEntity.setAttribute('animation__zoom', {
        property: 'position',
        to: `${newPos.x} ${newPos.y} ${newPos.z}`,
        dur: 1200,
        easing: 'easeInOutCubic'
    });
}

// Select a part
function selectPart(name, mesh) {
    // Clear previous selection
    if (highlightedMesh && highlightedMesh.material) {
        if (highlightedMesh.material.emissive) {
            highlightedMesh.material.emissive.setHex(highlightedMesh.userData.originalEmissive || 0x000000);
        }
        if (highlightedMesh.el) {
            highlightedMesh.el.classList.remove('highlighted');
        }
    }
    
    selectedPart = name;
    
    if (mesh) {
        highlightMesh(mesh);
    }
    
    updatePartInfo(name);
}

// Clear selection
function clearSelection() {
    if (highlightedMesh && highlightedMesh.material) {
        if (highlightedMesh.material.emissive) {
            highlightedMesh.material.emissive.setHex(highlightedMesh.userData.originalEmissive || 0x000000);
        }
        if (highlightedMesh.el) {
            highlightedMesh.el.classList.remove('highlighted');
        }
        highlightedMesh = null;
    }
    
    selectedPart = null;
    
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
        partDesc.textContent = `Information for "${name}" - check anatomy.json to add details.`;
        partSystem.textContent = '-';
        partFunction.textContent = '-';
        partType.textContent = '-';
    }
}

// Toggle layer visibility
function toggleLayer(layerId) {
    const layer = document.getElementById(layerId);
    if (!layer) return;

    const currentVisible = layer.getAttribute('visible');
    const isVisible = currentVisible === true || currentVisible === 'true';
    
    layer.setAttribute('visible', !isVisible);

    const btn = document.querySelector(`.layer-item[onclick*="${layerId}"]`);
    if (btn) {
        btn.classList.toggle('active', !isVisible);
    }
}

// Show all layers
function showAllLayers() {
    MODEL_CONFIGS.forEach(config => {
        const layer = document.getElementById(config.id);
        if (layer) {
            layer.setAttribute('visible', 'true');
        }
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
        document.querySelector(`.layer-item[onclick*="${config.id}"]`)?.classList.remove('active');
    });
}

// Reset view
function resetView() {
    const camera = document.querySelector('[camera]');
    if (!camera) return;

    clearSelection();

    camera.setAttribute('animation', {
        property: 'position',
        to: '-0.3 2 2',
        dur: 800,
        easing: 'easeOutQuad'
    });
}

// Start initialization
window.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, starting initialization...');
    init().catch(error => {
        console.error('Initialization failed:', error);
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
